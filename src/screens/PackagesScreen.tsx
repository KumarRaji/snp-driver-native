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
  TextInput,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { getPackages, purchaseSubscription, getActiveSubscription, getProfile, payRemainingSubscription, handleLogoutIfRequired } from '../api/driverApi';
import CustomAlert from '../components/CustomAlert';
import { openRazorpayCheckout } from '../utils/razorpay';

const PackagesScreen = () => {
  const [packages, setPackages] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedPackage, setSelectedPackage] = useState<any>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeSubscriptions, setActiveSubscriptions] = useState<any[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [paymentMode, setPaymentMode] = useState<'FULL' | 'PARTIAL'>('FULL');
  const [partialAmount, setPartialAmount] = useState('');
  const [payLaterAllowed, setPayLaterAllowed] = useState(false);
  const [payRemainingTarget, setPayRemainingTarget] = useState<any>(null);
  const [payRemainingAmount, setPayRemainingAmount] = useState('');
  const [payRemainingVisible, setPayRemainingVisible] = useState(false);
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
      const [pkgData, subData, profileData] = await Promise.all([getPackages(), getActiveSubscription(), getProfile()]);
      if (await handleLogoutIfRequired(pkgData, navigation)) return;
      if (await handleLogoutIfRequired(subData, navigation)) return;
      if (await handleLogoutIfRequired(profileData, navigation)) return;

      const normalized = (pkgData?.packages || []).map((pkg: any) => ({
        ...pkg,
        category: pkg.category || pkg.plan?.category || pkg.type || '',
      }));
      setPackages(normalized);
      setPayLaterAllowed(Boolean((profileData?.user || profileData)?.payLaterAllowed));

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
    setPaymentMode('FULL');
    setPartialAmount('');
    setModalVisible(true);
  };

  const closeModal = () => {
    setModalVisible(false);
    setSelectedPackage(null);
    setPaymentMode('FULL');
    setPartialAmount('');
  };

  const handlePayment = async (method: string) => {
    if (!selectedPackage) return;
    const isPartial = paymentMode === 'PARTIAL';
    const paidAmount = isPartial ? parseFloat(partialAmount) : selectedPackage.price;
    if (isPartial && !payLaterAllowed) {
      showAlert('Pay Later Not Approved', 'Pay Later is available only after admin approval.', [], 'warning');
      return;
    }
    if (isPartial && (!Number.isFinite(paidAmount) || paidAmount <= 0 || paidAmount >= selectedPackage.price)) {
      showAlert('Invalid Amount', `Enter an amount between ₹1 and ₹${selectedPackage.price - 1}.`, [], 'warning');
      return;
    }

    const completePurchase = async (transactionId?: string) => {
      setLoading(true);
      try {
        const res = await purchaseSubscription(selectedPackage.id, method, paidAmount, transactionId);
        if (await handleLogoutIfRequired(res, navigation)) return;
        if (res?.error || res?.success === false) {
          showAlert('Error', res.error || res.message || 'Payment Failed', [], 'error');
          return;
        }
        await new Promise(resolve => setTimeout(resolve, 500));
        await fetchAll();
        closeModal();
        showAlert('Success', 'Subscription Activated Successfully', [
          { text: 'OK', onPress: () => { hideAlert(); navigation.navigate('REQUESTS'); } },
        ], 'success');
      } catch {
        showAlert('Error', 'Payment Failed', [], 'error');
      } finally {
        setLoading(false);
      }
    };

    if (method === 'RAZORPAY') {
      await openRazorpayCheckout({
        amount: paidAmount,
        purpose: 'DRIVER_PACKAGE',
        referenceId: selectedPackage.id,
        description: `Package: ${selectedPackage.name}`,
        onSuccess: async ({ paymentId }) => completePurchase(paymentId),
        onError: message => showAlert('Payment Failed', message, [], 'error'),
      });
      return;
    }

    await completePurchase();
  };

  const handlePayRemaining = async (method: string) => {
    if (!payRemainingTarget) return;
    const amount = parseFloat(payRemainingAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > payRemainingTarget.remainingAmount) {
      showAlert('Invalid Amount', `Enter an amount between ₹1 and ₹${payRemainingTarget.remainingAmount}.`, [], 'warning');
      return;
    }

    const completePayment = async (transactionId?: string) => {
      setLoading(true);
      try {
        const res = await payRemainingSubscription(payRemainingTarget.id, amount, method, transactionId);
        if (await handleLogoutIfRequired(res, navigation)) return;
        if (res?.error || res?.success === false) throw new Error(res.error || res.message);
        setPayRemainingVisible(false);
        setPayRemainingTarget(null);
        setPayRemainingAmount('');
        await fetchAll();
        showAlert('Success', 'Remaining amount paid successfully.', [], 'success');
      } catch (error: any) {
        showAlert('Error', error?.message || 'Payment failed.', [], 'error');
      } finally {
        setLoading(false);
      }
    };

    if (method === 'RAZORPAY') {
      await openRazorpayCheckout({
        amount,
        purpose: 'DRIVER_PACKAGE_REMAINING',
        referenceId: payRemainingTarget.id,
        description: `Remaining Due: ${payRemainingTarget.plan?.name || 'Driver Package'}`,
        onSuccess: async ({ paymentId }) => completePayment(paymentId),
        onError: message => showAlert('Payment Failed', message, [], 'error'),
      });
      return;
    }
    await completePayment();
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
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  style={[styles.payFullBtn, paymentMode === 'FULL' && { backgroundColor: '#0B192C' }]}
                  onPress={() => setPaymentMode('FULL')}
                >
                  <Text style={[styles.payFullBtnText, paymentMode === 'FULL' && { color: '#fff' }]}>Pay Full</Text>
                </TouchableOpacity>
                {payLaterAllowed && (
                  <TouchableOpacity
                    style={[styles.payFullBtn, paymentMode === 'PARTIAL' && { backgroundColor: '#ea580c', borderColor: '#ea580c' }]}
                    onPress={() => setPaymentMode('PARTIAL')}
                  >
                    <Text style={[styles.payFullBtnText, paymentMode === 'PARTIAL' && { color: '#fff' }]}>Pay Later</Text>
                  </TouchableOpacity>
                )}
              </View>
              {!payLaterAllowed && (
                <Text style={styles.payLaterNote}>
                  Pay Later is available only after admin approval. Contact the admin to enable it.
                </Text>
              )}
              {paymentMode === 'PARTIAL' && selectedPackage && (
                <View style={styles.partialBox}>
                  <Text style={styles.partialWarning}>Pay part now — remaining due within 5 days.</Text>
                  <TextInput
                    style={styles.partialInput}
                    keyboardType="numeric"
                    value={partialAmount}
                    onChangeText={setPartialAmount}
                    placeholder={`Enter amount (max ₹${selectedPackage.price - 1})`}
                  />
                  {partialAmount && Number(partialAmount) > 0 && Number(partialAmount) < selectedPackage.price && (
                    <Text style={styles.remainingText}>
                      Remaining ₹{(selectedPackage.price - Number(partialAmount)).toFixed(0)} due in 5 days
                    </Text>
                  )}
                </View>
              )}

              {/* Pay Via */}
              <Text style={[styles.modalSectionLabel, { marginTop: 14 }]}>Pay Via</Text>

              <TouchableOpacity
                style={[styles.payButton, styles.razorpayButton]}
                onPress={() => handlePayment('RAZORPAY')}
                disabled={loading}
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

      {activeSubscriptions.some(sub => sub.paymentStatus === 'PARTIAL' && Number(sub.remainingAmount || 0) > 0) && (
        <View style={styles.pendingCard}>
          <Text style={styles.pendingTitle}>Pending Package Payments</Text>
          {activeSubscriptions
            .filter(sub => sub.paymentStatus === 'PARTIAL' && Number(sub.remainingAmount || 0) > 0)
            .map(sub => (
              <View key={sub.id} style={styles.pendingRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.pendingName}>{sub.plan?.name || 'Driver Package'}</Text>
                  <Text style={styles.pendingDue}>Remaining ₹{Number(sub.remainingAmount).toLocaleString('en-IN')}</Text>
                </View>
                <TouchableOpacity
                  style={styles.payRemainingButton}
                  onPress={() => {
                    setPayRemainingTarget(sub);
                    setPayRemainingAmount('');
                    setPayRemainingVisible(true);
                  }}
                >
                  <Text style={styles.payRemainingText}>Pay Remaining</Text>
                </TouchableOpacity>
              </View>
            ))}
        </View>
      )}

      <Modal visible={payRemainingVisible} transparent animationType="slide">
        <View style={styles.overlay}>
          <TouchableOpacity style={styles.overlayDismiss} onPress={() => setPayRemainingVisible(false)} />
          <View style={styles.modal}>
            <View style={[styles.modalHeader, { backgroundColor: '#ea580c' }]}>
              <Text style={styles.modalHeaderLabel}>Pay Remaining Amount</Text>
              <Text style={styles.modalPackageName}>{payRemainingTarget?.plan?.name || 'Driver Package'}</Text>
              <Text style={styles.modalPrice}>₹{payRemainingTarget?.remainingAmount || 0}</Text>
            </View>
            <View style={styles.modalBody}>
              <TextInput
                style={styles.partialInput}
                keyboardType="numeric"
                value={payRemainingAmount}
                onChangeText={setPayRemainingAmount}
                placeholder={`Max ₹${payRemainingTarget?.remainingAmount || 0}`}
              />
              <TouchableOpacity
                style={[styles.payButton, styles.razorpayButton]}
                onPress={() => handlePayRemaining('RAZORPAY')}
                disabled={loading}
              >
                <Text style={styles.payText}>Pay Online (Razorpay)</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.payButton, styles.cashButton]}
                onPress={() => handlePayRemaining('CASH')}
                disabled={loading}
              >
                <Text style={styles.payText}>{loading ? 'Processing...' : 'CASH'}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setPayRemainingVisible(false)} style={{ paddingVertical: 10 }}>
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
  payFullBtn: { flex: 1, backgroundColor: '#fff', borderWidth: 1, borderColor: '#d1d5db', paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginBottom: 8 },
  payFullBtnText: { color: '#374151', fontWeight: '700', fontSize: 14 },
  payLaterNote: { fontSize: 11, color: '#6b7280', fontWeight: '500', marginBottom: 4, lineHeight: 16 },
  partialBox: { backgroundColor: '#fff7ed', borderWidth: 1, borderColor: '#fed7aa', borderRadius: 12, padding: 12, marginTop: 8 },
  partialWarning: { color: '#c2410c', fontSize: 11, fontWeight: '700', marginBottom: 8 },
  partialInput: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, color: '#111827', fontWeight: '700' },
  remainingText: { color: '#ea580c', fontSize: 11, fontWeight: '700', marginTop: 8 },
  pendingCard: { marginHorizontal: 15, marginBottom: 15, backgroundColor: '#fff7ed', borderWidth: 1, borderColor: '#fed7aa', borderRadius: 14, padding: 14 },
  pendingTitle: { color: '#9a3412', fontSize: 13, fontWeight: '900', textTransform: 'uppercase', marginBottom: 10 },
  pendingRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: '#fed7aa', paddingTop: 10, marginTop: 10 },
  pendingName: { color: '#111827', fontSize: 13, fontWeight: '800' },
  pendingDue: { color: '#c2410c', fontSize: 12, fontWeight: '700', marginTop: 3 },
  payRemainingButton: { backgroundColor: '#ea580c', borderRadius: 9, paddingHorizontal: 12, paddingVertical: 9 },
  payRemainingText: { color: '#fff', fontSize: 11, fontWeight: '800' },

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
