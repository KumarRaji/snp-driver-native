import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Linking,
  RefreshControl,
  Modal,
  TextInput,
} from 'react-native';
import {
  getRequests,
  respondRequest,
  getActiveSubscription,
  getFreeListingRides,
  claimFreeListingRide,
  handleLogoutIfRequired,
} from '../api/driverApi';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import CustomAlert from '../components/CustomAlert';
import { useLanguage } from '../context/LanguageContext';

type RequestsTab = 'PENDING' | 'FREE_LISTING' | 'HISTORY';

const formatDateTime = (date: string) => {
  if (!date) return 'N/A';
  const d = new Date(date);
  return `${d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })}, ${d.toLocaleDateString('en-GB')}`;
};

const RequestsScreen = () => {
  const { t } = useLanguage();
  const [tab, setTab] = useState<RequestsTab>('PENDING');
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [historyRequests, setHistoryRequests] = useState<any[]>([]);
  const [freeListingRides, setFreeListingRides] = useState<any[]>([]);
  const [activeSubscription, setActiveSubscription] = useState<any>(null);
  const [activeSubscriptions, setActiveSubscriptions] = useState<any[]>([]);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [loadingSub, setLoadingSub] = useState(true);
  const [loadingFreeListing, setLoadingFreeListing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [claimingRide, setClaimingRide] = useState<any>(null);
  const [claimPaymentMethod, setClaimPaymentMethod] = useState<'UPI' | 'ONLINE' | 'CASH'>('UPI');
  const [claimPaymentRef, setClaimPaymentRef] = useState('');
  const [isClaiming, setIsClaiming] = useState(false);
  const [unlockedRide, setUnlockedRide] = useState<any>(null);
  const [alertInfo, setAlertInfo] = useState({
    visible: false,
    title: '',
    message: '',
    type: 'info' as 'info' | 'success' | 'error' | 'warning',
    buttons: [] as any[],
  });
  const navigation = useNavigation<any>();

  const showAlert = (
    title: string,
    message: string,
    buttons: any[] = [],
    type: 'info' | 'success' | 'error' | 'warning' = 'info'
  ) => setAlertInfo({ visible: true, title, message, buttons, type });
  const hideAlert = () => setAlertInfo((prev) => ({ ...prev, visible: false }));

  const fetchFreeListing = useCallback(async () => {
    setLoadingFreeListing(true);
    try {
      const data = await getFreeListingRides();
      if (await handleLogoutIfRequired(data, navigation)) return;
      setFreeListingRides(data.rides || []);
    } catch {
      setFreeListingRides([]);
    } finally {
      setLoadingFreeListing(false);
    }
  }, [navigation]);

  const fetchRequests = useCallback(async () => {
    try {
      setLoadingSub(true);

      const [pending, history, subscription] = await Promise.all([
        getRequests('PENDING'),
        getRequests('HISTORY'),
        getActiveSubscription(),
      ]);

      if (await handleLogoutIfRequired(pending, navigation)) return;
      if (await handleLogoutIfRequired(history, navigation)) return;
      if (await handleLogoutIfRequired(subscription, navigation)) return;

      setPendingRequests(pending.requests || []);
      setHistoryRequests(history.requests || []);
      setActiveSubscription(subscription);

      const subscriptions = subscription?.activeSubscriptions;
      setActiveSubscriptions(
        Array.isArray(subscriptions) && subscriptions.length > 0
          ? subscriptions
          : subscription?.plan
            ? [subscription]
            : []
      );
    } catch {
    } finally {
      setLoadingSub(false);
    }
  }, [navigation]);

  useEffect(() => {
    if (tab === 'FREE_LISTING') fetchFreeListing();
  }, [tab, fetchFreeListing]);

  useFocusEffect(
    useCallback(() => {
      fetchRequests();
      if (tab === 'FREE_LISTING') fetchFreeListing();

      const interval = setInterval(() => {
        if (tab === 'FREE_LISTING') fetchFreeListing();
        else fetchRequests();
      }, 15000);
      return () => clearInterval(interval);
    }, [fetchRequests, fetchFreeListing, tab])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    if (tab === 'FREE_LISTING') await fetchFreeListing();
    else await fetchRequests();
    setRefreshing(false);
  };

  const performAction = async (id: string, action: 'ACCEPTED' | 'REJECTED') => {
    setLoadingId(id);
    try {
      const res = await respondRequest(id, action);
      if (await handleLogoutIfRequired(res, navigation)) return;

      setPendingRequests((prev) => prev.filter((request) => request.id !== id));
      showAlert(
        action === 'ACCEPTED' ? 'Booking Accepted!' : 'Booking Declined',
        action === 'ACCEPTED'
          ? 'You have successfully accepted this booking.'
          : 'You have declined this booking request.',
        [{ text: 'Done', onPress: hideAlert }],
        action === 'ACCEPTED' ? 'success' : 'info'
      );
      fetchRequests();
    } catch {
      showAlert('Error', 'Unable to update this request. Please try again.', [{ text: 'OK', onPress: hideAlert }], 'error');
    } finally {
      setLoadingId(null);
    }
  };

  const handleAction = (id: string, action: 'ACCEPTED' | 'REJECTED') => {
    showAlert(
      action === 'ACCEPTED' ? 'Accept Request?' : 'Reject Request?',
      'Are you sure?',
      [
        { text: 'Cancel', style: 'cancel', onPress: hideAlert },
        { text: 'Yes', onPress: () => { hideAlert(); performAction(id, action); } },
      ],
      'warning'
    );
  };

  const claimRide = async () => {
    if (!claimingRide) return;
    setIsClaiming(true);
    try {
      const res = await claimFreeListingRide(claimingRide.id, claimPaymentMethod, claimPaymentRef);
      if (await handleLogoutIfRequired(res, navigation)) return;
      if (res.error) throw new Error(res.error);

      setUnlockedRide(res.booking || res.ride || claimingRide);
      setClaimingRide(null);
      fetchFreeListing();
    } catch (error: any) {
      showAlert(
        'Unable to Unlock',
        error?.message || 'Failed to claim ride',
        [{ text: 'OK', onPress: hideAlert }],
        'error'
      );
    } finally {
      setIsClaiming(false);
    }
  };

  const openWhatsApp = (phone: string) => {
    const digits = (phone || '').replace(/[^0-9]/g, '');
    if (!digits) return;
    Linking.openURL(`https://wa.me/91${digits.slice(-10)}`);
  };

  const hasPackage = activeSubscriptions.length > 0;
  const visiblePending = pendingRequests.filter(
    (request) => !request.availableAt || new Date(request.availableAt).getTime() <= Date.now()
  );

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.toggle}>
          {([
            { id: 'PENDING', label: t('requests.package', 'Package Requests') },
            { id: 'FREE_LISTING', label: `📢 ${t('requests.free', 'Free Listing')}` },
            { id: 'HISTORY', label: t('requests.history', 'History') },
          ] as { id: RequestsTab; label: string }[]).map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.tab, tab === item.id && styles.activeTab]}
              onPress={() => setTab(item.id)}
            >
              <Text style={tab === item.id ? styles.activeText : styles.text}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {tab === 'PENDING' && (
          <>
            {loadingSub ? (
              <View style={styles.loadingCard}><ActivityIndicator color="#0B192C" /></View>
            ) : !hasPackage ? (
              <View style={styles.warningCard}>
                <Text style={styles.warningIcon}>⚠</Text>
                <Text style={styles.warningTitle}>Package Required for Direct Requests</Text>
                <Text style={styles.warningText}>
                  Choose a driver package to receive booking requests, or browse open rides in Free Listing.
                </Text>
                <View style={styles.warningActions}>
                  <TouchableOpacity style={styles.packageBtn} onPress={() => navigation.navigate('PACKAGES')}>
                    <Text style={styles.packageBtnText}>Go to Packages</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.freeBtn} onPress={() => setTab('FREE_LISTING')}>
                    <Text style={styles.freeBtnText}>View Free Listing</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <>
                <View style={styles.activeCard}>
                  <View style={styles.activeRow}>
                    <View style={styles.activeCheck}><Feather name="check" size={14} color="#059669" /></View>
                    <View style={styles.activeTextWrap}>
                      <Text style={styles.activeTitle}>
                        {t('requests.active', 'Active Subscriptions')} ({activeSubscriptions.length})
                      </Text>
                      <Text style={styles.activeSubtitle}>
                        {t('requests.receiving', 'Receiving trips matching your active packages')}
                      </Text>
                      {activeSubscriptions.map((sub, index) => {
                        const maxDuties = sub.maxDuties ?? sub.plan?.maxDuties ?? 0;
                        const dutiesCompleted = sub.dutiesCompleted ?? 0;
                        const dutiesLeft = maxDuties > 0
                          ? Math.max(0, maxDuties - dutiesCompleted)
                          : null;

                        return (
                          <View key={sub.id || index} style={styles.subscriptionRow}>
                            {sub.plan?.category && (
                              <Text style={styles.subscriptionCategory}>{sub.plan.category}</Text>
                            )}
                            <Text style={styles.activeName}>{sub.plan?.name || sub.name || 'Package Active'}</Text>
                            <View style={styles.subscriptionMeta}>
                              {sub.plan?.type && (
                                <Text style={styles.metaBadge}>
                                  {sub.plan.type === 'BOTH' ? 'LOCAL + OUTSTATION' : sub.plan.type}
                                </Text>
                              )}
                              {sub.endDate && (
                                <Text style={styles.daysBadge}>
                                  {Math.max(0, Math.ceil((new Date(sub.endDate).getTime() - Date.now()) / 86400000))}d left
                                </Text>
                              )}
                              {dutiesLeft !== null && (
                                <Text style={styles.dutiesBadge}>{dutiesLeft} duties left</Text>
                              )}
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  </View>
                  <View style={styles.greenDot} />
                </View>

                <Text style={styles.pendingHeading}>{t('requests.pending', 'Pending Requests')}</Text>
                {visiblePending.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Feather name="inbox" size={30} color="#9ca3af" />
                    <Text style={styles.emptyTitle}>No pending requests</Text>
                  </View>
                ) : visiblePending.map((request) => (
                  <View key={request.id} style={styles.requestCard}>
                    <Text style={styles.dateText}>🚗 Going — {formatDateTime(request.booking?.startDateTime)}</Text>
                    {request.booking?.endDateTime && (
                      <Text style={styles.dateText}>🏠 Return — {formatDateTime(request.booking.endDateTime)}</Text>
                    )}
                    {request.booking?.estimateAmount != null && (
                      <Text style={styles.webPrice}>₹{request.booking.estimateAmount}</Text>
                    )}
                    {request.booking?.paymentMethod && (
                      <Text style={styles.payment}>Payment: {request.booking.paymentMethod}</Text>
                    )}
                    <Text style={styles.serviceBadge}>{request.booking?.serviceType || 'LOCAL_HOURLY'}</Text>
                    {renderRoute(request.booking)}
                    <View style={styles.btnRow}>
                      <TouchableOpacity
                        style={styles.declineBtn}
                        onPress={() => handleAction(request.id, 'REJECTED')}
                        disabled={loadingId === request.id}
                      >
                        {loadingId === request.id ? <ActivityIndicator /> : <Text>Decline</Text>}
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.acceptBtn}
                        onPress={() => handleAction(request.id, 'ACCEPTED')}
                        disabled={loadingId === request.id}
                      >
                        {loadingId === request.id ? <ActivityIndicator color="#fff" /> : <Text style={styles.acceptText}>Accept</Text>}
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </>
            )}
          </>
        )}

        {tab === 'FREE_LISTING' && (
          <>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderLeft}>
                <View style={styles.freeTitleRow}>
                  <Text style={styles.sectionTitle}>📢 {t('requests.free_title', 'Free Listing Rides')}</Text>
                  <Text style={styles.openMarketplaceBadge}>{t('requests.open_marketplace', 'Open Marketplace')}</Text>
                </View>
                <Text style={styles.sectionSubtitle}>
                  Open rides available to all registered drivers. Pay the listing fee to unlock customer details and take the ride.
                </Text>
              </View>
              <TouchableOpacity style={styles.refreshBtn} onPress={fetchFreeListing}>
                <Feather name="refresh-cw" size={14} color="#0B192C" />
                <Text style={styles.refreshText}>{t('requests.refresh', 'Refresh')}</Text>
              </TouchableOpacity>
            </View>
            {loadingFreeListing ? (
              <View style={styles.loadingCard}><ActivityIndicator color="#0B192C" /></View>
            ) : freeListingRides.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyIcon}>📢</Text>
                <Text style={styles.emptyTitle}>{t('requests.no_free', 'No Free Listing Rides Right Now')}</Text>
                <Text style={styles.emptySubtitle}>
                  {t('requests.no_free_description', 'When new trips become available for open claim, they will appear here. Check back soon or click Refresh.')}
                </Text>
              </View>
            ) : freeListingRides.map((ride) => (
              <View key={ride.id} style={styles.requestCard}>
                <View style={styles.freeTopRow}>
                  <View style={styles.freeBadges}>
                    <Text style={styles.freeBadge}>📢 FREE LISTING</Text>
                    {ride.serviceType && <Text style={styles.serviceBadgeSmall}>{ride.serviceType}</Text>}
                    {ride.tripType && <Text style={styles.tripTypeBadge}>{ride.tripType}</Text>}
                  </View>
                  <View style={styles.unlockFee}>
                    <Text style={styles.unlockFeeLabel}>UNLOCK FEE</Text>
                    <Text style={styles.unlockFeeValue}>₹{ride.freeListingFee || 0}</Text>
                  </View>
                </View>
                <View style={styles.freeDateRow}>
                  <View style={styles.freeDateBlock}>
                    <Text style={styles.dateText}>📅 {formatDateTime(ride.startDateTime)}</Text>
                    {ride.duration && <Text style={styles.durationText}>Duration: {ride.duration}</Text>}
                  </View>
                  <View style={styles.earningsWrap}>
                    <Text style={styles.earningsLabel}>TRIP EARNINGS</Text>
                    <Text style={styles.tripEarnings}>₹{ride.estimateAmount || 0}</Text>
                  </View>
                </View>
                {renderRoute(ride)}
                {ride.isUnlocked ? (
                  <View style={styles.unlockedBox}>
                    <View style={styles.unlockedHeader}>
                      <Text style={styles.unlockedTitle}>✓ Unlocked & Claimed by You</Text>
                      <Text style={styles.activeBadgeSmall}>ACTIVE</Text>
                    </View>
                    <Text style={styles.customerName}>Customer: {ride.customer?.name}</Text>
                    <Text style={styles.customerPhone}>Phone: {ride.customer?.phone}</Text>
                    <View style={styles.contactRow}>
                      <TouchableOpacity style={styles.callBtn} onPress={() => Linking.openURL(`tel:${ride.customer?.phone}`)}>
                        <Text style={styles.contactBtnText}>📞 Call Customer</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.whatsappBtn} onPress={() => openWhatsApp(ride.customer?.phone)}>
                        <Text style={styles.contactBtnText}>💬 WhatsApp</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <View style={styles.lockedBox}>
                    <View style={styles.lockedHeader}>
                      <View>
                        <Text style={styles.lockedTitle}>Customer: {ride.customer?.name || 'Customer'}</Text>
                        <Text style={styles.lockedPhone}>🔒 •••••••••• (Hidden)</Text>
                      </View>
                      <Text style={styles.lockedBadge}>Locked</Text>
                    </View>
                    <Text style={styles.lockedHint}>
                      Full contact number, pickup address and direct chat unlock immediately after paying the ₹{ride.freeListingFee || 0} unlock fee.
                    </Text>
                  </View>
                )}
                {!ride.isUnlocked && (
                  <TouchableOpacity
                    style={styles.unlockBtn}
                    onPress={() => {
                      setClaimingRide(ride);
                      setClaimPaymentRef(`FL_PAY_${Date.now()}`);
                    }}
                  >
                    <Text style={styles.unlockBtnText}>🔓 Pay ₹{ride.freeListingFee || 0} & Unlock Ride</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </>
        )}

        {tab === 'HISTORY' && (
          <>
            {activeSubscriptions.some((sub) =>
              (sub.excessPerRide || sub.plan?.excessAmountPerRide || 0) > 0 ||
              (sub.excessDue || 0) > 0
            ) && (
              <View style={styles.ledgerCard}>
                <Text style={styles.ledgerTitle}>Excess Amount Ledger</Text>
                <Text style={styles.ledgerSubtitle}>Per-ride excess amount summary for your active packages</Text>
                {activeSubscriptions
                  .filter((sub) =>
                    (sub.excessPerRide || sub.plan?.excessAmountPerRide || 0) > 0 ||
                    (sub.excessDue || 0) > 0
                  )
                  .map((sub, index) => {
                    const rate = sub.excessPerRide ?? sub.plan?.excessAmountPerRide ?? 0;
                    const rides = sub.dutiesCompleted || 0;
                    const total = sub.totalExcess ?? rides * rate;
                    const paid = sub.excessPaid ?? sub.commissionPaid ?? 0;
                    const due = sub.excessDue ?? Math.max(0, total - paid);

                    return (
                      <View key={sub.id || index} style={styles.ledgerItem}>
                        <View style={styles.ledgerItemHeader}>
                          <View style={styles.ledgerPackage}>
                            <Text style={styles.ledgerPackageName}>{sub.plan?.name || sub.name || 'Package'}</Text>
                            {sub.plan?.category && (
                              <Text style={styles.ledgerCategory}>{sub.plan.category}</Text>
                            )}
                          </View>
                          <Text style={due > 0 ? styles.ledgerDueBadge : styles.ledgerSettledBadge}>
                            {due > 0 ? `₹${Math.round(due)} Due` : '✓ All Settled'}
                          </Text>
                        </View>
                        <View style={styles.ledgerStats}>
                          <View style={styles.ledgerStat}>
                            <Text style={styles.ledgerStatLabel}>EXCESS / RIDE</Text>
                            <Text style={styles.ledgerStatValue}>
                              {rate > 0 ? `₹${rate}` : total > 0 ? 'As recorded' : '—'}
                            </Text>
                          </View>
                          <View style={styles.ledgerStat}>
                            <Text style={styles.ledgerStatLabel}>TOTAL ({rides} RIDES)</Text>
                            <Text style={styles.ledgerStatValue}>₹{Math.round(total)}</Text>
                          </View>
                          <View style={styles.ledgerStat}>
                            <Text style={styles.ledgerStatLabel}>PAID TO ADMIN</Text>
                            <Text style={[styles.ledgerStatValue, styles.ledgerPaid]}>₹{Math.round(paid)}</Text>
                          </View>
                        </View>
                        {due > 0 && (
                          <Text style={styles.ledgerOutstanding}>
                            Outstanding ₹{Math.round(due)} excess amount to be settled at Admin office
                          </Text>
                        )}
                      </View>
                    );
                  })}
              </View>
            )}
            <Text style={styles.historyHeading}>{t('requests.request_history', 'Request History')}</Text>
            {historyRequests.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>{t('requests.no_history', 'No request history')}</Text>
              </View>
            ) : historyRequests.map((request) => (
              <View key={request.id} style={styles.historyCard}>
                <View style={styles.historyTop}>
                  <View>
                    <Text style={styles.date}>{formatDateTime(request.booking?.startDateTime)}</Text>
                    {request.booking?.estimateAmount != null && (
                      <Text style={styles.priceBlack}>₹{request.booking.estimateAmount}</Text>
                    )}
                    <Text style={styles.type}>{request.booking?.serviceType || 'LOCAL_HOURLY'}</Text>
                  </View>
                  <View style={[
                    styles.statusBadge,
                    request.status === 'ACCEPTED'
                      ? styles.accepted
                      : request.status === 'EXPIRED'
                        ? styles.expired
                        : request.status === 'ALLOCATED TO ANOTHER'
                          ? styles.allocated
                          : request.status === 'PENDING'
                            ? styles.pending
                            : styles.rejected,
                  ]}>
                    <Text style={styles.statusText}>{request.status}</Text>
                  </View>
                </View>
                {renderRoute(request.booking)}
              </View>
            ))}
          </>
        )}
      </ScrollView>

      <Modal visible={!!claimingRide} transparent animationType="fade" onRequestClose={() => setClaimingRide(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>🔓 Unlock & Claim Ride</Text>
              <TouchableOpacity onPress={() => setClaimingRide(null)}>
                <Feather name="x" size={20} color="#6b7280" />
              </TouchableOpacity>
            </View>
            <View style={styles.claimSummary}>
              <Text style={styles.claimRoute} numberOfLines={2}>
                {claimingRide?.pickupLocation} → {claimingRide?.dropLocation}
              </Text>
              <Text style={styles.claimFare}>Trip Fare: ₹{claimingRide?.estimateAmount || 0}</Text>
              <Text style={styles.claimFee}>Unlock Fee: ₹{claimingRide?.freeListingFee || 0}</Text>
            </View>
            <Text style={styles.modalLabel}>Select Payment Method</Text>
            {([
              { id: 'UPI', label: 'UPI / GPay / PhonePe / Paytm', description: 'Instant Unlock via UPI' },
              { id: 'ONLINE', label: 'Online Card / NetBanking', description: 'Instant Gateway payment' },
              { id: 'CASH', label: 'Office Settlement / Post-Trip', description: 'Settle at office' },
            ] as { id: 'UPI' | 'ONLINE' | 'CASH'; label: string; description: string }[]).map((option) => (
              <TouchableOpacity
                key={option.id}
                style={[styles.paymentOption, claimPaymentMethod === option.id && styles.paymentOptionActive]}
                onPress={() => setClaimPaymentMethod(option.id)}
              >
                <View style={[styles.radio, claimPaymentMethod === option.id && styles.radioActive]} />
                <View>
                  <Text style={styles.paymentOptionText}>{option.label}</Text>
                  <Text style={styles.paymentOptionDescription}>{option.description}</Text>
                </View>
              </TouchableOpacity>
            ))}
            {claimPaymentMethod === 'UPI' && (
              <View style={styles.upiBox}>
                <Text style={styles.upiLabel}>Company UPI ID</Text>
                <Text style={styles.upiId}>drivemate@upi</Text>
              </View>
            )}
            <TextInput
              style={styles.referenceInput}
              value={claimPaymentRef}
              onChangeText={setClaimPaymentRef}
              placeholder="Payment reference (optional)"
              placeholderTextColor="#9ca3af"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setClaimingRide(null)}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirm} onPress={claimRide} disabled={isClaiming}>
                {isClaiming ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.modalConfirmText}>Confirm & Pay ₹{claimingRide?.freeListingFee || 0}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={!!unlockedRide} transparent animationType="fade" onRequestClose={() => setUnlockedRide(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, styles.successModal]}>
            <View style={styles.successIcon}><Feather name="check" size={32} color="#059669" /></View>
            <Text style={styles.successTitle}>Ride Unlocked!</Text>
            <Text style={styles.successSubtitle}>Customer contact details are now available.</Text>
            <View style={styles.claimSummary}>
              <Text style={styles.claimRoute}>Customer: {unlockedRide?.customer?.name}</Text>
              <Text style={styles.claimFare}>Phone: {unlockedRide?.customer?.phone}</Text>
              <Text style={styles.claimFare}>Pickup: {unlockedRide?.pickupLocation}</Text>
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.callBtn} onPress={() => Linking.openURL(`tel:${unlockedRide?.customer?.phone}`)}>
                <Text style={styles.contactBtnText}>📞 Call</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.whatsappBtn} onPress={() => openWhatsApp(unlockedRide?.customer?.phone)}>
                <Text style={styles.contactBtnText}>💬 WhatsApp</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.doneBtn} onPress={() => setUnlockedRide(null)}>
              <Text style={styles.doneBtnText}>Done</Text>
            </TouchableOpacity>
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

const renderRoute = (booking: any) => (
  <View style={styles.timelineRow}>
    <View style={styles.timelineLeft}>
      <View style={styles.outerDot}><View style={styles.innerDot} /></View>
      <View style={styles.line} />
      <Feather name="map-pin" size={14} color="#111827" />
    </View>
    <View style={styles.timelineRight}>
      <Text style={styles.label}>Pickup</Text>
      <Text style={styles.locationDark}>{booking?.pickupLocation || 'N/A'}</Text>
      <Text style={[styles.label, { marginTop: 10 }]}>Drop-off</Text>
      <Text style={styles.locationDark}>{booking?.dropLocation || 'N/A'}</Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  container: { padding: 18, paddingBottom: 48 },
  toggle: { flexDirection: 'row', backgroundColor: '#f3f4f6', borderRadius: 12, marginBottom: 18, padding: 4 },
  tab: { flex: 1, minHeight: 48, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  activeTab: { backgroundColor: '#0B192C' },
  text: { color: '#6b7280', fontSize: 13, fontWeight: '700', textAlign: 'center' },
  activeText: { color: '#fff', fontSize: 13, fontWeight: '800', textAlign: 'center' },
  loadingCard: { height: 140, backgroundColor: '#f9fafb', borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  warningCard: { backgroundColor: '#fffbeb', padding: 24, borderRadius: 18, marginTop: 8, alignItems: 'center', borderWidth: 1, borderColor: '#fde68a' },
  warningIcon: { fontSize: 28, marginBottom: 8 },
  warningTitle: { fontSize: 18, fontWeight: '800', marginBottom: 8, color: '#92400e', textAlign: 'center' },
  warningText: { fontSize: 15, lineHeight: 22, color: '#78350f', textAlign: 'center', marginBottom: 18 },
  warningActions: { flexDirection: 'row', gap: 8 },
  packageBtn: { backgroundColor: '#0B192C', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 10 },
  packageBtnText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  freeBtn: { backgroundColor: '#f59e0b', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 10 },
  freeBtnText: { color: '#111827', fontWeight: '800', fontSize: 13 },
  activeCard: { backgroundColor: '#fff', padding: 18, borderRadius: 16, marginBottom: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', borderWidth: 1, borderColor: '#e5e7eb' },
  activeRow: { flexDirection: 'row', flex: 1, gap: 10 },
  activeCheck: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#d1fae5', alignItems: 'center', justifyContent: 'center' },
  activeTextWrap: { flex: 1 },
  activeTitle: { fontSize: 12, color: '#059669', fontWeight: '900', textTransform: 'uppercase', marginBottom: 8 },
  activeSubtitle: { color: '#6b7280', fontSize: 12, marginBottom: 8 },
  subscriptionRow: { backgroundColor: '#f9fafb', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb', padding: 12, marginBottom: 8 },
  subscriptionCategory: { color: '#6b7280', fontSize: 10, fontWeight: '900', textTransform: 'uppercase', marginBottom: 3 },
  activeName: { fontWeight: '800', color: '#111827', fontSize: 15 },
  subscriptionMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 6 },
  metaBadge: { backgroundColor: '#e5e7eb', color: '#374151', fontSize: 9, fontWeight: '800', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10, overflow: 'hidden' },
  daysBadge: { backgroundColor: '#d1fae5', color: '#047857', fontSize: 9, fontWeight: '800', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10, overflow: 'hidden' },
  dutiesBadge: { backgroundColor: '#ede9fe', color: '#6d28d9', fontSize: 9, fontWeight: '900', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10, overflow: 'hidden' },
  greenDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#10b981', marginTop: 3 },
  pendingHeading: { color: '#111827', fontSize: 19, fontWeight: '900', marginTop: 4, marginBottom: 2 },
  emptyBox: { backgroundColor: '#f9fafb', padding: 32, borderRadius: 16, alignItems: 'center', marginTop: 12, borderWidth: 1, borderColor: '#f3f4f6' },
  emptyIcon: { fontSize: 28, marginBottom: 8 },
  emptyTitle: { color: '#6b7280', textAlign: 'center', marginTop: 10, fontWeight: '700', fontSize: 15 },
  emptySubtitle: { color: '#9ca3af', textAlign: 'center', marginTop: 6, fontSize: 14 },
  requestCard: { backgroundColor: '#fff', borderRadius: 16, padding: 18, marginTop: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  dateText: { fontSize: 14, lineHeight: 20, color: '#6b7280' },
  webPrice: { fontSize: 26, fontWeight: '900', marginTop: 8, color: '#111827' },
  payment: { fontSize: 15, color: '#6b7280', marginTop: 3 },
  serviceBadge: { backgroundColor: '#dbeafe', color: '#2563eb', alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, marginTop: 10, fontSize: 12, fontWeight: '700', overflow: 'hidden' },
  timelineRow: { flexDirection: 'row', marginTop: 16 },
  timelineLeft: { alignItems: 'center', marginRight: 12, paddingTop: 4, height: 92 },
  timelineRight: { flex: 1 },
  line: { width: 2, flex: 1, backgroundColor: '#d1d5db', marginVertical: 4, borderRadius: 2 },
  label: { fontSize: 13, color: '#9ca3af', fontWeight: '700' },
  outerDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: '#111827', alignItems: 'center', justifyContent: 'center' },
  innerDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#111827' },
  locationDark: { fontWeight: '700', fontSize: 16, lineHeight: 22, marginTop: 3, color: '#111827' },
  btnRow: { flexDirection: 'row', marginTop: 16, gap: 12 },
  declineBtn: { flex: 1, backgroundColor: '#e5e7eb', paddingVertical: 15, borderRadius: 14, alignItems: 'center' },
  acceptBtn: { flex: 1, backgroundColor: '#0B192C', paddingVertical: 15, borderRadius: 14, alignItems: 'center' },
  acceptText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10, gap: 8 },
  sectionHeaderLeft: { flex: 1, minWidth: 0 },
  freeTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  sectionTitle: { fontSize: 19, fontWeight: '900', color: '#111827' },
  sectionSubtitle: { width: '100%', fontSize: 13, lineHeight: 18, color: '#6b7280', marginTop: 4 },
  openMarketplaceBadge: { backgroundColor: '#fef3c7', color: '#78350f', borderWidth: 1, borderColor: '#fcd34d', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, fontSize: 9, fontWeight: '900', overflow: 'hidden' },
  refreshBtn: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', backgroundColor: '#f3f4f6', gap: 6, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10 },
  refreshText: { color: '#0B192C', fontSize: 12, fontWeight: '800' },
  freeTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  freeBadges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 6, flex: 1, minWidth: 0 },
  freeBadge: { backgroundColor: '#fef3c7', color: '#92400e', borderWidth: 1, borderColor: '#fcd34d', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, fontSize: 11, fontWeight: '900', overflow: 'hidden' },
  serviceBadgeSmall: { backgroundColor: '#eff6ff', color: '#1d4ed8', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, fontSize: 11, fontWeight: '800', overflow: 'hidden' },
  tripTypeBadge: { backgroundColor: '#f3f4f6', color: '#374151', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, fontSize: 10, fontWeight: '700', overflow: 'hidden' },
  unlockFee: { width: 92, alignItems: 'flex-end', marginLeft: 4 },
  unlockFeeLabel: { color: '#9ca3af', fontSize: 9, fontWeight: '800' },
  unlockFeeValue: { minWidth: 72, textAlign: 'center', color: '#78350f', backgroundColor: '#fffbeb', borderWidth: 1, borderColor: '#fde68a', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, fontSize: 15, fontWeight: '900', marginTop: 3, overflow: 'hidden' },
  freeDateRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginTop: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6', paddingBottom: 10 },
  freeDateBlock: { flex: 1, minWidth: 0, paddingRight: 6 },
  earningsWrap: { alignItems: 'flex-end', flexShrink: 0, paddingLeft: 6 },
  earningsLabel: { color: '#9ca3af', fontSize: 8, fontWeight: '900' },
  durationText: { color: '#9ca3af', fontSize: 11, marginTop: 4 },
  tripEarnings: { color: '#059669', fontSize: 24, fontWeight: '900' },
  unlockedBox: { backgroundColor: '#ecfdf5', borderWidth: 1, borderColor: '#a7f3d0', borderRadius: 12, padding: 12, marginTop: 10 },
  unlockedHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  unlockedTitle: { flex: 1, color: '#047857', fontWeight: '800', fontSize: 14 },
  activeBadgeSmall: { backgroundColor: '#a7f3d0', color: '#065f46', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, fontSize: 9, fontWeight: '900', overflow: 'hidden' },
  customerName: { color: '#111827', fontWeight: '800', fontSize: 15, marginTop: 10 },
  customerPhone: { color: '#374151', fontSize: 14, marginTop: 4, fontFamily: 'monospace' },
  contactRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  callBtn: { flex: 1, minWidth: 0, backgroundColor: '#059669', paddingVertical: 11, paddingHorizontal: 6, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  whatsappBtn: { flex: 1, minWidth: 0, backgroundColor: '#25D366', paddingVertical: 11, paddingHorizontal: 6, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  contactBtnText: { color: '#fff', fontWeight: '800', fontSize: 12, textAlign: 'center' },
  lockedBox: { backgroundColor: '#f9fafb', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, padding: 12, marginTop: 10 },
  lockedHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  lockedTitle: { color: '#374151', fontWeight: '700', fontSize: 14 },
  lockedPhone: { color: '#9ca3af', fontFamily: 'monospace', fontSize: 13, marginTop: 6 },
  lockedBadge: { backgroundColor: '#fef3c7', color: '#92400e', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, fontSize: 9, fontWeight: '900', overflow: 'hidden' },
  lockedHint: { color: '#6b7280', fontSize: 13, lineHeight: 18, marginTop: 10, fontStyle: 'italic' },
  unlockBtn: { backgroundColor: '#0B192C', paddingVertical: 15, borderRadius: 14, alignItems: 'center', marginTop: 12 },
  unlockBtnText: { color: '#fff', fontWeight: '900', fontSize: 15 },
  ledgerCard: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#f3f4f6', borderRadius: 16, padding: 16, marginBottom: 14 },
  ledgerTitle: { color: '#111827', fontSize: 16, fontWeight: '900' },
  ledgerSubtitle: { color: '#6b7280', fontSize: 12, marginTop: 4, marginBottom: 12 },
  ledgerItem: { backgroundColor: '#f9fafb', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, padding: 12, marginTop: 8 },
  ledgerItemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', borderBottomWidth: 1, borderBottomColor: '#e5e7eb', paddingBottom: 10, marginBottom: 10 },
  ledgerPackage: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, flex: 1, marginRight: 6 },
  ledgerPackageName: { color: '#111827', fontSize: 13, fontWeight: '900' },
  ledgerCategory: { backgroundColor: '#e5e7eb', color: '#374151', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, fontSize: 9, fontWeight: '900', textTransform: 'uppercase', overflow: 'hidden' },
  ledgerDueBadge: { backgroundColor: '#ffedd5', color: '#9a3412', borderWidth: 1, borderColor: '#fed7aa', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 12, fontSize: 9, fontWeight: '900', overflow: 'hidden' },
  ledgerSettledBadge: { backgroundColor: '#d1fae5', color: '#065f46', borderWidth: 1, borderColor: '#a7f3d0', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 12, fontSize: 9, fontWeight: '900', overflow: 'hidden' },
  ledgerStats: { flexDirection: 'row', gap: 6 },
  ledgerStat: { flex: 1, backgroundColor: '#fff', borderWidth: 1, borderColor: '#f3f4f6', borderRadius: 8, alignItems: 'center', paddingHorizontal: 4, paddingVertical: 8 },
  ledgerStatLabel: { color: '#9ca3af', fontSize: 8, fontWeight: '900', textAlign: 'center' },
  ledgerStatValue: { color: '#374151', fontSize: 12, fontWeight: '900', marginTop: 4, textAlign: 'center' },
  ledgerPaid: { color: '#059669' },
  ledgerOutstanding: { backgroundColor: '#fff7ed', color: '#c2410c', borderWidth: 1, borderColor: '#fed7aa', borderRadius: 8, fontSize: 10, fontWeight: '700', textAlign: 'center', marginTop: 10, paddingVertical: 8, paddingHorizontal: 6 },
  historyHeading: { fontSize: 19, fontWeight: '900', color: '#111827', marginBottom: 4 },
  historyCard: { backgroundColor: '#fff', padding: 18, borderRadius: 14, marginTop: 12, borderWidth: 1, borderColor: '#e5e7eb' },
  historyTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  date: { fontSize: 12, color: '#6b7280' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  accepted: { backgroundColor: '#dcfce7' },
  rejected: { backgroundColor: '#fee2e2' },
  expired: { backgroundColor: '#ffedd5' },
  allocated: { backgroundColor: '#ede9fe' },
  pending: { backgroundColor: '#f3f4f6' },
  statusText: { fontSize: 11, fontWeight: '900', color: '#374151' },
  priceBlack: { fontSize: 21, fontWeight: '900', marginTop: 6, color: '#111827' },
  type: { backgroundColor: '#e0e7ff', alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, marginTop: 7, fontSize: 11, fontWeight: '700', color: '#3730a3', overflow: 'hidden' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 16 },
  modalCard: { backgroundColor: '#fff', borderRadius: 20, padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  modalTitle: { fontSize: 20, fontWeight: '900', color: '#111827' },
  claimSummary: { backgroundColor: '#f9fafb', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 14, padding: 14, marginBottom: 14 },
  claimRoute: { color: '#111827', fontWeight: '800', fontSize: 14 },
  claimFare: { color: '#374151', fontSize: 14, marginTop: 7 },
  claimFee: { color: '#92400e', fontSize: 15, fontWeight: '900', marginTop: 7 },
  modalLabel: { color: '#374151', fontWeight: '800', fontSize: 14, marginBottom: 9 },
  paymentOption: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, padding: 12, marginBottom: 8 },
  paymentOptionActive: { borderColor: '#0B192C', backgroundColor: '#eff6ff' },
  radio: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#9ca3af', marginRight: 8 },
  radioActive: { borderColor: '#0B192C', backgroundColor: '#0B192C' },
  paymentOptionText: { color: '#111827', fontSize: 14, fontWeight: '700' },
  paymentOptionDescription: { color: '#6b7280', fontSize: 11, marginTop: 2 },
  upiBox: { backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe', borderRadius: 10, alignItems: 'center', padding: 10, marginTop: 4 },
  upiLabel: { color: '#1e40af', fontSize: 10, fontWeight: '800' },
  upiId: { color: '#111827', backgroundColor: '#fff', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, marginTop: 4, fontFamily: 'monospace', fontWeight: '900' },
  referenceInput: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, paddingHorizontal: 12, height: 46, marginTop: 10, color: '#111827', fontSize: 14 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  modalCancel: { flex: 1, borderWidth: 1, borderColor: '#d1d5db', borderRadius: 12, alignItems: 'center', paddingVertical: 13 },
  modalCancelText: { color: '#374151', fontWeight: '800', fontSize: 14 },
  modalConfirm: { flex: 1.4, backgroundColor: '#0B192C', borderRadius: 12, alignItems: 'center', paddingVertical: 13 },
  modalConfirmText: { color: '#fff', fontWeight: '900', fontSize: 14 },
  successModal: { alignItems: 'center' },
  successIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#d1fae5', alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  successTitle: { color: '#111827', fontSize: 20, fontWeight: '900' },
  successSubtitle: { color: '#6b7280', fontSize: 12, marginTop: 4, textAlign: 'center' },
  doneBtn: { backgroundColor: '#0B192C', borderRadius: 10, alignItems: 'center', paddingVertical: 11, width: '100%', marginTop: 8 },
  doneBtnText: { color: '#fff', fontWeight: '900' },
});

export default RequestsScreen;
