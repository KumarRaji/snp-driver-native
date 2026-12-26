import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Modal,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { getPackages, purchaseSubscription, getActiveSubscription, handleLogoutIfRequired } from '../api/driverApi';
import CustomAlert from '../components/CustomAlert';

const PackagesScreen = () => {
  const [packages, setPackages] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedPackage, setSelectedPackage] = useState<any>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeSubscriptions, setActiveSubscriptions] = useState<any[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [alertInfo, setAlertInfo] = useState({ visible: false, title: '', message: '', type: 'info' as const, buttons: [] as any[] });
  const navigation = useNavigation<any>();

  const showAlert = (title: string, message: string, buttons: any[] = [], type: 'info' | 'success' | 'error' | 'warning' = 'info') =>
    setAlertInfo({ visible: true, title, message, buttons, type: type as 'info' });
  const hideAlert = () => setAlertInfo(prev => ({ ...prev, visible: false }));

  const availableCategories = useMemo(() => {
    const defaults = ['Silver', 'Silver Plus', 'Gold', 'Gold Plus', 'Platinum', 'Diamond'];
    const pkgCats = packages.map(p => p.category).filter(Boolean);
    return ['All', ...Array.from(new Set([...defaults, ...pkgCats]))];
  }, [packages]);

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    setIsFetching(true);
    try {
      const [pkgData, subData] = await Promise.all([getPackages(), getActiveSubscription()]);
      if (await handleLogoutIfRequired(pkgData, navigation)) return;
      if (await handleLogoutIfRequired(subData, navigation)) return;

      const normalized = (pkgData?.packages || []).map((pkg: any) => ({
        ...pkg,
        category: pkg.category || pkg.plan?.category || pkg.type || '',
      }));
      setPackages(normalized);

      if (subData?.activeSubscriptions && Array.isArray(subData.activeSubscriptions)) {
        setActiveSubscriptions(subData.activeSubscriptions);
      } else if (subData?.plan) {
        setActiveSubscriptions([subData]);
      } else {
        setActiveSubscriptions([]);
      }
    } finally {
      setIsFetching(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchAll();
    setRefreshing(false);
  };

  const openPaymentModal = (pkg: any) => {
    setSelectedPackage(pkg);
    setModalVisible(true);
  };

  const closeModal = () => {
    setModalVisible(false);
    setSelectedPackage(null);
  };

  const handlePayment = async (method: string) => {
    if (!selectedPackage) return;
    setLoading(true);
    try {
      const res = await purchaseSubscription(selectedPackage.id, method);
      if (await handleLogoutIfRequired(res, navigation)) return;

      if (res?.error || res?.success === false) {
        showAlert('Error', res.error || res.message || 'Payment Failed ❌', [], 'error');
        return;
      }

      await new Promise(resolve => setTimeout(resolve, 1000));
      const subData = await getActiveSubscription();
      if (subData?.activeSubscriptions && Array.isArray(subData.activeSubscriptions)) {
        setActiveSubscriptions(subData.activeSubscriptions);
      } else if (subData?.plan) {
        setActiveSubscriptions([subData]);
      }

      closeModal();
      showAlert('Success', 'Subscription Activated Successfully ✅', [
        { text: 'OK', onPress: () => { hideAlert(); navigation.navigate('REQUESTS'); } },
      ], 'success');
    } catch {
      showAlert('Error', 'Payment Failed ❌', [], 'error');
    } finally {
      setLoading(false);
    }
  };

  const getActiveSub = (pkgId: string) =>
    activeSubscriptions.find(s => s.plan?.id === pkgId && s.status === 'ACTIVE');

  const getDaysLeft = (sub: any) => {
    if (!sub?.endDate) return 0;
    return Math.max(0, Math.ceil((new Date(sub.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
  };

  const filteredPackages = packages.filter(pkg =>
    selectedCategory === 'All' || (pkg.category || '').trim().toLowerCase() === selectedCategory.trim().toLowerCase()
  );

  if (isFetching) {
    return <ActivityIndicator style={{ marginTop: 60 }} size="large" />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#F5F5F5' }}>
      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Driver Packages</Text>
          <Text style={styles.subtitle}>
            Subscribe to multiple packages (e.g. Silver + Diamond) to receive all matching customer trips.
          </Text>
        </View>

        {/* Category Filter */}
        <View style={styles.categoryContainer}>
          {availableCategories.map(cat => (
            <TouchableOpacity
              key={cat}
              style={[styles.categoryButton, selectedCategory === cat && styles.categoryButtonActive]}
              onPress={() => setSelectedCategory(cat)}
            >
              <Text style={[styles.categoryText, selectedCategory === cat && styles.categoryTextActive]}>
                {cat}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Package Cards */}
        {filteredPackages.map(pkg => {
          const activeSub = getActiveSub(pkg.id);
          const daysLeft = getDaysLeft(activeSub);
          const isActive = Boolean(activeSub && daysLeft > 0);
          const dutiesLeft = activeSub?.maxDuties > 0
            ? Math.max(0, activeSub.maxDuties - (activeSub.dutiesCompleted || 0))
            : null;

          return (
            <View key={pkg.id} style={[styles.card, isActive && styles.activeCard]}>
              {isActive && (
                <View style={styles.activeBadge}>
                  <View style={styles.activeDot} />
                  <Text style={styles.activeBadgeText}>ACTIVE SUBSCRIBED</Text>
                </View>
              )}

              {/* Top row: title + type badge */}
              <View style={styles.cardTopRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.packageTitle}>
                    {pkg.category ? `${pkg.category} ` : ''}₹{pkg.price}
                  </Text>
                  <Text style={styles.packageName}>
                    {pkg.name}
                    <Text style={styles.packageDuration}> · {pkg.duration} days</Text>
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  {pkg.type && (
                    <View style={[styles.typeBadge, pkg.type === 'LOCAL' ? styles.typeBadgeLocal : pkg.type === 'OUTSTATION' ? styles.typeBadgeOutstation : styles.typeBadgeBoth]}>
                      <Text style={[styles.typeBadgeText, pkg.type === 'LOCAL' ? { color: '#1d4ed8' } : pkg.type === 'OUTSTATION' ? { color: '#7e22ce' } : { color: '#c2410c' }]}>
                        {pkg.type === 'BOTH' ? 'LOCAL + OUTSTATION' : pkg.type}
                      </Text>
                    </View>
                  )}
                  {isActive && (
                    <>
                      <View style={styles.daysLeftBadge}>
                        <Text style={styles.daysLeftText}>{daysLeft} days left</Text>
                      </View>
                      {dutiesLeft !== null && (
                        <Text style={styles.dutiesLeftText}>{dutiesLeft} duties left</Text>
                      )}
                    </>
                  )}
                </View>
              </View>

              {/* Description */}
              {pkg.description ? <Text style={styles.desc}>{pkg.description}</Text> : null}

              {/* Min hours pill */}
              {pkg.minHours > 0 && (
                <View style={styles.minHoursPill}>
                  <Text style={styles.minHoursText}>
                    Min {pkg.minHours}hr{pkg.baseFare > 0 ? ` ₹${pkg.baseFare}` : ''} · ₹{pkg.extraPerHourRate}/extra hr
                  </Text>
                </View>
              )}

              <Text style={styles.paymentNote}>One time payment · Non-Refundable</Text>

              <TouchableOpacity
                style={[styles.button, isActive && styles.activeButton]}
                onPress={() => openPaymentModal(pkg)}
              >
                <Text style={[styles.buttonText, isActive && styles.activeButtonText]}>
                  {isActive ? '✓ Subscribed (Tap to Extend / Renew)' : '+ Choose Package & Pay'}
                </Text>
              </TouchableOpacity>
            </View>
          );
        })}

        {filteredPackages.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No packages available in this category.</Text>
          </View>
        )}
      </ScrollView>

      {/* Payment Modal - bottom sheet matching web */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.overlay}>
          <TouchableOpacity style={styles.overlayDismiss} onPress={closeModal} />
          <View style={styles.modal}>
            {/* Dark header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalHeaderLabel}>Subscribe Package</Text>
              {selectedPackage && (
                <>
                  <Text style={styles.modalPackageName}>{selectedPackage.name}</Text>
                  <Text style={styles.modalPrice}>₹{selectedPackage.price}</Text>
                  <Text style={styles.modalMeta}>
                    {selectedPackage.duration} days · {selectedPackage.category}
                  </Text>
                  {selectedPackage.minHours > 0 && (
                    <Text style={styles.modalMinHours}>
                      Min {selectedPackage.minHours}hr{selectedPackage.baseFare > 0 ? ` ₹${selectedPackage.baseFare}` : ''} · ₹{selectedPackage.extraPerHourRate}/extra hr
                    </Text>
                  )}
                </>
              )}
            </View>

            <View style={styles.modalBody}>
              {/* Payment Option */}
              <Text style={styles.modalSectionLabel}>Payment Option</Text>
              <View style={styles.payFullBtn}>
                <Text style={styles.payFullBtnText}>Pay Full</Text>
              </View>
              <Text style={styles.payLaterNote}>
                Pay Later is available only after admin approval. Contact the admin to enable it.
              </Text>

              {/* Pay Via */}
              <Text style={[styles.modalSectionLabel, { marginTop: 14 }]}>Pay Via</Text>

              <TouchableOpacity
                style={[styles.payButton, styles.razorpayButton]}
                onPress={() => {
                  showAlert(
                    'Coming Soon',
                    'Online payment via Razorpay will be available soon. Please use Cash for now.',
                    [{ text: 'OK', onPress: hideAlert }],
                    'info'
                  );
                }}
              >
                <Text style={styles.payText}>Pay Online (Razorpay)</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.payButton, styles.cashButton]}
                onPress={() => handlePayment('CASH')}
                disabled={loading}
              >
                <Text style={styles.payText}>{loading ? 'Processing...' : 'CASH'}</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={closeModal} style={{ marginTop: 2, paddingVertical: 10 }}>
                <Text style={styles.cancel}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <CustomAlert
        visible={alertInfo.visible}
        title={alertInfo.title}
        message={alertInfo.message}
        type={alertInfo.type}
        buttons={alertInfo.buttons}
      />
    </View>
  );
};

export default PackagesScreen;

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 15 },

  header: { marginTop: 10, marginBottom: 15, alignItems: 'center' },
  title: { fontSize: 22, fontWeight: 'bold' },
  subtitle: { fontSize: 13, color: '#666', marginTop: 5, textAlign: 'center' },

  categoryContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginBottom: 18 },
  categoryButton: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e5e5' },
  categoryButtonActive: { backgroundColor: '#0B192C', borderColor: '#0B192C' },
  categoryText: { fontSize: 13, fontWeight: '600', color: '#666' },
  categoryTextActive: { color: '#fff', fontWeight: '700' },

  card: { backgroundColor: '#fff', padding: 18, marginBottom: 20, borderRadius: 16, elevation: 3, shadowColor: '#000', shadowOpacity: 0.07, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, borderWidth: 2, borderColor: 'transparent' },
  activeCard: { borderColor: '#10b981', backgroundColor: '#f0fdf4' },

  activeBadge: { flexDirection: 'row', alignItems: 'center', position: 'absolute', top: -12, left: 14, backgroundColor: '#059669', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, gap: 5 },
  activeDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#fff' },
  activeBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },

  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 },

  packageTitle: { fontSize: 16, fontWeight: '700', color: '#111' },
  packageName: { fontSize: 13, color: '#666', marginTop: 3 },
  packageDuration: { color: '#999', fontWeight: '400' },

  typeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  typeBadgeLocal: { backgroundColor: '#dbeafe' },
  typeBadgeOutstation: { backgroundColor: '#f3e8ff' },
  typeBadgeBoth: { backgroundColor: '#ffedd5' },
  typeBadgeText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },

  daysLeftBadge: { backgroundColor: '#d1fae5', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginTop: 4 },
  daysLeftText: { fontSize: 11, fontWeight: '700', color: '#065f46' },
  dutiesLeftText: { fontSize: 10, fontWeight: '600', color: '#6b7280', marginTop: 2 },

  desc: { fontSize: 13, color: '#777', marginTop: 4, marginBottom: 8 },

  minHoursPill: { alignSelf: 'flex-start', backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, marginBottom: 8 },
  minHoursText: { fontSize: 11, fontWeight: '800', color: '#1d4ed8' },

  paymentNote: { fontSize: 11, fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: 0.3, marginBottom: 8 },

  button: { backgroundColor: '#0B192C', paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 4 },
  activeButton: { backgroundColor: 'rgba(16,185,129,0.1)', borderWidth: 1, borderColor: 'rgba(16,185,129,0.3)' },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  activeButtonText: { color: '#065f46' },

  emptyState: { alignItems: 'center', paddingVertical: 40 },
  emptyText: { color: '#9ca3af', fontSize: 14 },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center' },
  overlayDismiss: { ...StyleSheet.absoluteFillObject },
  modal: { backgroundColor: '#fff', borderRadius: 20, overflow: 'hidden', width: '85%' },

  modalSectionLabel: { fontSize: 11, fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  payFullBtn: { backgroundColor: '#0B192C', paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginBottom: 8 },
  payFullBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  payLaterNote: { fontSize: 11, color: '#6b7280', fontWeight: '500', marginBottom: 4, lineHeight: 16 },

  modalHeader: { backgroundColor: '#0B192C', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 18 },
  modalHeaderLabel: { fontSize: 12, fontWeight: '700', color: '#9ca3af', marginBottom: 4 },
  modalPackageName: { fontSize: 18, fontWeight: '800', color: '#fff' },
  modalPrice: { fontSize: 26, fontWeight: '900', color: '#fff', marginTop: 2 },
  modalMeta: { fontSize: 12, color: '#9ca3af', marginTop: 2 },
  modalMinHours: { fontSize: 12, color: '#93c5fd', fontWeight: '600', marginTop: 4 },

  modalBody: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24 },

  payButton: { width: '100%', paddingVertical: 15, borderRadius: 14, alignItems: 'center', marginBottom: 10 },
  cashButton: { backgroundColor: '#22c55e' },
  razorpayButton: { backgroundColor: '#3b82f6' },
  payText: { color: '#fff', fontSize: 15, fontWeight: '700', letterSpacing: 0.3 },

  cancel: { textAlign: 'center', marginTop: 4, color: '#6b7280', fontSize: 14, fontWeight: '500' },
});
