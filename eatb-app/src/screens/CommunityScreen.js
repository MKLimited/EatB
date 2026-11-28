import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  TextInput,
  Modal,
  SafeAreaView,
  ActivityIndicator,
  RefreshControl,
  Platform,
  StatusBar,
  Alert,
  Share
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from './supabase';
import { useProfile } from '../utils/useProfile';
import { REPORT_REASONS, noticeText, formatDateTime } from '../utils/moderation';

const MAX_POST_LENGTH = 1000;

const timeAgo = (iso) => {
  const time = new Date(iso).getTime();
  if (!time) return '';
  const minutes = Math.floor(Math.max(0, Date.now() - time) / 60000);
  if (minutes < 1) return 'Vừa xong';
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ngày trước`;
  return new Date(time).toLocaleDateString('vi-VN');
};

const Avatar = ({ uri, name, size, style }) => {
  const base = { width: size, height: size, borderRadius: size / 2 };
  if (uri) return <Image source={{ uri }} style={[base, style]} />;
  return (
    <View style={[base, { backgroundColor: '#38BDF8', justifyContent: 'center', alignItems: 'center' }, style]}>
      <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: size * 0.45 }}>
        {(name || '?').charAt(0).toUpperCase()}
      </Text>
    </View>
  );
};

export default function CommunityScreen() {
  const { user: currentUser, profile, displayName } = useProfile();

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [newPostText, setNewPostText] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [postingStatus, setPostingStatus] = useState({ muted: false, until: null, reason: null });
  const [reportTarget, setReportTarget] = useState(null); // bài đang được báo cáo
  const [reportReason, setReportReason] = useState(null);
  const [reportNote, setReportNote] = useState('');
  const [isReporting, setIsReporting] = useState(false);
  const [reportedIds, setReportedIds] = useState(() => new Set());

  const fetchPosts = useCallback(async () => {
    try {
      const { data, error } = await supabase.rpc('community_feed', { p_limit: 50 });
      if (error) {
        if (error.code === '42883' || error.code === 'PGRST202' || /community_feed/i.test(error.message || '')) {
          const { data: rows, error: rowsError } = await supabase
            .from('posts').select('*').order('created_at', { ascending: false }).limit(50);
          if (rowsError) throw rowsError;
          setPosts((rows ?? []).map((p) => ({ ...p, likes_count: 0, is_liked: false })));
          return;
        }
        throw error;
      }
      setPosts(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Lỗi tải bảng tin:', error.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadModerationInfo = useCallback(async () => {
    try {
      const { data: status, error: statusError } = await supabase.rpc('my_posting_status');
      if (!statusError && status) setPostingStatus(status);

      const { data: notices, error: noticeError } = await supabase.rpc('my_moderation_notices');
      if (!noticeError && Array.isArray(notices) && notices.length > 0) {
        Alert.alert(
          'Thông báo từ đội ngũ kiểm duyệt',
          notices.map(noticeText).join('\n\n'),
          [{ text: 'Đã hiểu', onPress: () => { supabase.rpc('ack_moderation_notices'); } }]
        );
      }
    } catch (err) {
      console.log('Không tải được thông tin kiểm duyệt:', err.message);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchPosts(); loadModerationInfo(); }, [fetchPosts, loadModerationInfo]));

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchPosts();
  }, [fetchPosts]);

  const openComposer = () => {
    if (postingStatus.muted) {
      const until = postingStatus.until ? `đến ${formatDateTime(postingStatus.until)}` : 'vĩnh viễn';
      Alert.alert(
        'Bạn đang bị cấm đăng bài',
        `Thời hạn: ${until}.${postingStatus.reason ? `\nLý do: ${postingStatus.reason}` : ''}`
      );
      return;
    }
    setModalVisible(true);
  };

  const handleCreatePost = async () => {
    const content = newPostText.trim();
    if (!content) {
      Alert.alert('Thông báo', 'Vui lòng nhập nội dung bài viết!');
      return;
    }
    if (!currentUser) {
      Alert.alert('Thông báo', 'Vui lòng đăng nhập để đăng bài.');
      return;
    }

    setIsPosting(true);
    try {
      const { data, error } = await supabase
        .from('posts')
        .insert({
          user_id: currentUser.id,
          user_name: displayName,
          user_avatar: profile?.avatar_url ?? null,
          content: content.slice(0, MAX_POST_LENGTH),
        })
        .select()
        .single();
      if (error) throw error;

      setPosts((prev) => [{ ...data, likes_count: 0, is_liked: false }, ...prev]);
      setNewPostText('');
      setModalVisible(false);
    } catch (error) {
      console.log('Lỗi đăng bài:', error.message);
      const blocked = error?.code === '42501' || /row-level security/i.test(error?.message || '');
      const tooFast = /rate_limited/.test(error?.message || '');
      Alert.alert(
        blocked ? 'Không thể đăng bài' : tooFast ? 'Bạn đăng bài quá nhanh' : 'Lỗi',
        blocked ? 'Tài khoản của bạn hiện không được phép đăng bài. Vui lòng kiểm tra thông báo từ đội ngũ kiểm duyệt.'
          : tooFast ? 'Mỗi 10 phút bạn được đăng tối đa 5 bài và mỗi ngày tối đa 30 bài. Vui lòng thử lại sau.'
          : 'Không thể gửi bài viết lúc này.'
      );
      if (blocked) { setModalVisible(false); loadModerationInfo(); }
    } finally {
      setIsPosting(false);
    }
  };

  const likingIds = useRef(new Set()); // các bài đang được gửi lượt thích: bỏ qua lần bấm tiếp theo cho tới khi xong

  const toggleLike = async (post) => {
    if (!currentUser || likingIds.current.has(post.id)) return;
    likingIds.current.add(post.id);
    const nextLiked = !post.is_liked;

    const apply = (liked, delta) =>
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, is_liked: liked, likes_count: p.likes_count + delta } : p))
      );
    apply(nextLiked, nextLiked ? 1 : -1);

    try {
      const { error } = nextLiked
        ? await supabase.from('post_likes').insert({ post_id: post.id, user_id: currentUser.id })
        : await supabase.from('post_likes').delete().eq('post_id', post.id).eq('user_id', currentUser.id);

      if (error) {
        console.log('Lỗi thả tim:', error.message);
        apply(!nextLiked, nextLiked ? -1 : 1);
        Alert.alert(
          /rate_limited/.test(error.message || '') ? 'Bạn thao tác quá nhanh' : 'Lỗi',
          /rate_limited/.test(error.message || '') ? 'Vui lòng đợi một chút rồi thử lại.' : 'Không thể lưu lượt thích.'
        );
      }
    } finally {
      likingIds.current.delete(post.id);
    }
  };

  const openReport = (post) => {
    setReportTarget(post);
    setReportReason(null);
    setReportNote('');
  };

  const submitReport = async () => {
    if (!reportTarget || !reportReason) return;
    setIsReporting(true);
    try {
      const { data, error } = await supabase.rpc('report_post', {
        p_post_id: reportTarget.id, p_reason: reportReason, p_note: reportNote.trim() || null,
      });
      if (error) throw error;

      const messages = {
        ok: ['Đã gửi báo cáo', 'Cảm ơn bạn. Đội ngũ kiểm duyệt sẽ xem xét bài viết này.'],
        already_reported: ['Đã báo cáo', 'Bạn đã báo cáo bài viết này rồi.'],
        own_post: ['Không thể báo cáo', 'Bạn không thể báo cáo bài viết của chính mình.'],
        not_found: ['Bài viết không còn', 'Bài viết này đã bị xóa hoặc ẩn.'],
        rate_limited: ['Quá nhiều báo cáo', 'Bạn đã gửi quá nhiều báo cáo hôm nay. Vui lòng thử lại sau.'],
      };
      const [title, text] = messages[data] ?? ['Đã gửi', 'Báo cáo đã được ghi nhận.'];
      if (data === 'ok' || data === 'already_reported') {
        setReportedIds((prev) => new Set(prev).add(reportTarget.id));
      }
      setReportTarget(null);
      Alert.alert(title, text);
      if (data === 'not_found') fetchPosts();
    } catch (error) {
      console.log('Lỗi báo cáo bài viết:', error.message);
      Alert.alert('Lỗi', 'Không thể gửi báo cáo lúc này.');
    } finally {
      setIsReporting(false);
    }
  };

  const confirmDelete = (post) => {
    Alert.alert('Xóa bài viết', 'Bạn có chắc muốn xóa bài viết này?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.from('posts').delete().eq('id', post.id);
          if (error) {
            Alert.alert('Lỗi', 'Không thể xóa bài viết lúc này.');
            return;
          }
          setPosts((prev) => prev.filter((p) => p.id !== post.id));
        },
      },
    ]);
  };

  const handleShare = async (post) => {
    try {
      await Share.share({ message: `${post.user_name || 'Người dùng EatB'}: ${post.content}\n\n— Chia sẻ từ EatB` });
    } catch (error) {
      console.log('Lỗi chia sẻ:', error.message);
    }
  };

  const renderPostItem = ({ item }) => {
    const isMine = item.user_id === currentUser?.id;
    const isHidden = item.status === 'hidden';
    const alreadyReported = reportedIds.has(item.id);

    return (
      <View style={styles.postCard}>
        {/* Thông tin tác giả */}
        <View style={styles.postHeader}>
          <Avatar uri={item.user_avatar} name={item.user_name} size={40} style={{ marginRight: 10 }} />
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{item.user_name || 'Người dùng EatB'}</Text>
            <Text style={styles.postTime}>{timeAgo(item.created_at)}</Text>
          </View>
          {isMine && !isHidden && (
            <TouchableOpacity style={styles.moreBtn} onPress={() => confirmDelete(item)}>
              <Ionicons name="trash-outline" size={20} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>

        {/* Bài của mình bị ẩn: chỉ mình nhìn thấy kèm lý do */}
        {isHidden && (
          <View style={styles.hiddenNotice}>
            <Ionicons name="eye-off-outline" size={16} color="#B91C1C" />
            <Text style={styles.hiddenNoticeText}>
              Bài viết này đã bị ẩn vì vi phạm quy định cộng đồng và chỉ mình bạn nhìn thấy.
              {item.hidden_reason ? `\nLý do: ${item.hidden_reason}` : ''}
            </Text>
          </View>
        )}

        {/* Nội dung bài viết */}
        <Text style={[styles.postContent, isHidden && { opacity: 0.6 }]}>{item.content}</Text>

        {/* Hình ảnh kèm theo (nếu có) */}
        {item.image_url && (
          <Image source={{ uri: item.image_url }} style={styles.postImage} resizeMode="cover" />
        )}

        {/* Thanh tương tác */}
        {!isHidden && (
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.actionBtn} onPress={() => toggleLike(item)}>
              <Ionicons
                name={item.is_liked ? 'heart' : 'heart-outline'}
                size={22}
                color={item.is_liked ? '#EF4444' : '#6B7280'}
              />
              <Text style={[styles.actionText, item.is_liked && { color: '#EF4444' }]}>
                {item.likes_count}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionBtn} onPress={() => handleShare(item)}>
              <Ionicons name="share-social-outline" size={20} color="#6B7280" />
              <Text style={styles.actionText}>Chia sẻ</Text>
            </TouchableOpacity>

            {!isMine && (
              <TouchableOpacity
                style={[styles.actionBtn, { marginLeft: 'auto' }]}
                onPress={() => (alreadyReported ? Alert.alert('Đã báo cáo', 'Bạn đã báo cáo bài viết này rồi.') : openReport(item))}
              >
                <Ionicons name={alreadyReported ? 'flag' : 'flag-outline'} size={19} color={alreadyReported ? '#EF4444' : '#9CA3AF'} />
                <Text style={[styles.actionText, alreadyReported && { color: '#EF4444' }]}>{alreadyReported ? 'Đã báo cáo' : 'Báo cáo'}</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Cộng đồng EatB</Text>
      </View>

      {/* Khung tạo bài viết nhanh */}
      <View style={styles.createPostBox}>
        <Avatar uri={profile?.avatar_url} name={displayName} size={36} style={{ marginRight: 10 }} />
        <TouchableOpacity style={styles.fakeInput} onPress={openComposer}>
          <Text style={styles.fakeInputText}>
            {postingStatus.muted ? 'Bạn đang bị cấm đăng bài' : 'Bạn muốn chia sẻ điều gì hôm nay?'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Danh sách Bảng tin (Feed) */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#10B981" />
        </View>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={item => item.id.toString()}
          renderItem={renderPostItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 100 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#10B981" />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="chatbubbles-outline" size={50} color="#D1D5DB" />
              <Text style={styles.emptyText}>Chưa có bài viết nào. Hãy là người đầu tiên chia sẻ nhé!</Text>
            </View>
          }
        />
      )}

      {/* Modal báo cáo bài viết */}
      <Modal visible={!!reportTarget} animationType="fade" transparent onRequestClose={() => setReportTarget(null)}>
        <View style={styles.reportOverlay}>
          <View style={styles.reportCard}>
            <Text style={styles.reportTitle}>Báo cáo bài viết</Text>
            <Text style={styles.reportSub}>Chọn lý do. Báo cáo của bạn được giữ ẩn danh với tác giả.</Text>
            {REPORT_REASONS.map((r) => (
              <TouchableOpacity key={r.key} style={styles.reasonRow} onPress={() => setReportReason(r.key)}>
                <Ionicons
                  name={reportReason === r.key ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={reportReason === r.key ? '#10B981' : '#9CA3AF'}
                />
                <Text style={styles.reasonText}>{r.label}</Text>
              </TouchableOpacity>
            ))}
            <TextInput
              style={styles.reportNote}
              placeholder="Ghi chú thêm (không bắt buộc)"
              placeholderTextColor="#9CA3AF"
              value={reportNote}
              onChangeText={setReportNote}
              maxLength={300}
              multiline
            />
            <View style={styles.reportActions}>
              <TouchableOpacity style={styles.reportCancel} onPress={() => setReportTarget(null)} disabled={isReporting}>
                <Text style={styles.reportCancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.reportSend, (!reportReason || isReporting) && { opacity: 0.4 }]}
                onPress={submitReport}
                disabled={!reportReason || isReporting}
              >
                {isReporting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.reportSendText}>Gửi báo cáo</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal soạn bài viết */}
      <Modal visible={modalVisible} animationType="slide" transparent={false} onRequestClose={() => setModalVisible(false)}>
        <SafeAreaView style={styles.modalSafeArea}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Ionicons name="close" size={26} color="#1F2937" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Tạo bài viết</Text>
            <TouchableOpacity
              style={[styles.publishBtn, !newPostText.trim() && { backgroundColor: '#A7F3D0' }]}
              onPress={handleCreatePost}
              disabled={!newPostText.trim() || isPosting}
            >
              {isPosting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.publishBtnText}>Đăng bài</Text>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.modalBody}>
            <View style={styles.modalUserRow}>
              <Avatar uri={profile?.avatar_url} name={displayName} size={40} style={{ marginRight: 10 }} />
              <Text style={styles.userName}>{displayName}</Text>
            </View>

            <TextInput
              style={styles.modalTextInput}
              placeholder="Hôm nay bạn đã ăn gì? Hãy chia sẻ công thức hoặc cảm nghĩ của mình..."
              placeholderTextColor="#9CA3AF"
              multiline
              autoFocus
              maxLength={MAX_POST_LENGTH}
              value={newPostText}
              onChangeText={setNewPostText}
            />
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1F2937',
  },
  createPostBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 10,
  },
  avatarSmall: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: 10,
  },
  fakeInput: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  fakeInputText: {
    color: '#6B7280',
    fontSize: 13,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 30,
  },
  emptyText: {
    marginTop: 12,
    color: '#9CA3AF',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  hiddenNotice: {
    flexDirection: 'row', backgroundColor: '#FEF2F2', borderRadius: 10, padding: 10, marginBottom: 10,
  },
  hiddenNoticeText: { flex: 1, marginLeft: 8, fontSize: 12, color: '#B91C1C', lineHeight: 18 },
  reportOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  reportCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20 },
  reportTitle: { fontSize: 17, fontWeight: '800', color: '#1F2937' },
  reportSub: { fontSize: 12, color: '#6B7280', marginTop: 4, marginBottom: 10 },
  reasonRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  reasonText: { marginLeft: 10, fontSize: 14, color: '#1F2937' },
  reportNote: {
    minHeight: 64, marginTop: 8, backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB',
    borderRadius: 12, padding: 10, fontSize: 13, color: '#111827', textAlignVertical: 'top',
  },
  reportActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  reportCancel: { flex: 1, height: 46, borderRadius: 12, backgroundColor: '#F3F4F6', justifyContent: 'center', alignItems: 'center' },
  reportCancelText: { color: '#374151', fontWeight: '700' },
  reportSend: { flex: 1.4, height: 46, borderRadius: 12, backgroundColor: '#EF4444', justifyContent: 'center', alignItems: 'center' },
  reportSendText: { color: '#FFFFFF', fontWeight: '800' },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  postCard: {
    backgroundColor: '#FFFFFF',
    marginBottom: 10,
    paddingTop: 14,
    paddingBottom: 8,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 10,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937',
  },
  postTime: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 2,
  },
  moreBtn: {
    padding: 4,
  },
  postContent: {
    fontSize: 14,
    lineHeight: 21,
    color: '#374151',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  postImage: {
    width: '100%',
    height: 240,
    marginBottom: 10,
  },
  actionRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: 8,
    paddingHorizontal: 16,
    justifyContent: 'space-around',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 12,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
    marginLeft: 6,
  },
  modalSafeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
  },
  publishBtn: {
    backgroundColor: '#10B981',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 18,
  },
  publishBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  modalBody: {
    flex: 1,
    padding: 16,
  },
  modalUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTextInput: {
    flex: 1,
    fontSize: 16,
    color: '#1F2937',
    textAlignVertical: 'top',
  },
});