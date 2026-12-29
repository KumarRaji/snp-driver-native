import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import AppHeader from '../components/AppHeader';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { getProfile, getActiveSubscription, getPackageBills, handleLogoutIfRequired, getTrips, deleteAccount } from '../api/driverApi';
import CustomAlert from '../components/CustomAlert';
import PackageBillModal from '../components/PackageBillModal';
import { SUPPORTED_LANGUAGES, useLanguage } from '../context/LanguageContext';

const BASE_URL = 'https://api.makecallsnp.com/api';

const ProfileScreen = () => {
  const navigation = useNavigation<any>();
  const { language, setLanguage, t } = useLanguage();
  const [profile, setProfile] = useState<any>(null);
  const [subscription, setSubscription] = useState<any>(null);
  const [activeSubscriptions, setActiveSubscriptions] = useState<any[]>([]);
  const [packageBills, setPackageBills] = useState<any[]>([]);
  const [trips, setTrips] = useState<any[]>([]);
  const [selectedLanguage, setSelectedLanguage] = useState('English');
  const [selectedBill, setSelectedBill] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [alertInfo, setAlertInfo] = useState({ visible: false, title: '', message: '', type: 'info' as const, buttons: [] as any[] });

  const showAlert = (title: string, message: string, buttons: any[] = [], type: 'info' | 'success' | 'error' | 'warning' = 'info') => setAlertInfo({ visible: true, title, message, buttons, type: type as 'info' });
  const hideAlert = () => setAlertInfo({ ...alertInfo, visible: false });

  useEffect(() => {
    fetchProfile();
    AsyncStorage.getItem('selected-language').then((language) => {
      if (language) setSelectedLanguage(language);
    });
  }, []);

  useEffect(() => {
    const option = SUPPORTED_LANGUAGES.find((item) => item.code === language);
    if (option) setSelectedLanguage(option.englishName);
  }, [language]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchProfile();
    setRefreshing(false);
  };

  const fetchProfile = async () => {
    try {
      const data = await getProfile();
      if (await handleLogoutIfRequired(data, navigation)) return;

      const subData = await getActiveSubscription();
      if (await handleLogoutIfRequired(subData, navigation)) return;

      const tripsData = await getTrips();
      if (await handleLogoutIfRequired(tripsData, navigation)) return;

      const billsData = await getPackageBills();
      if (await handleLogoutIfRequired(billsData, navigation)) return;

      setProfile(data?.user || data);
      setSubscription(subData);
      setTrips(tripsData?.trips || tripsData?.bookings || []);
      setActiveSubscriptions(
        subData?.activeSubscriptions && Array.isArray(subData.activeSubscriptions)
          ? subData.activeSubscriptions
          : subData?.plan
            ? [subData]
            : []
      );
      setPackageBills(Array.isArray(billsData?.bills) ? billsData.bills : []);
    } catch {
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <ActivityIndicator style={{ marginTop: 50 }} />;
  }

  const getDaysLeft = () => {
    if (!subscription?.endDate) return null;

    const end = new Date(subscription.endDate).getTime();
    const now = new Date().getTime();

    const diff = end - now;

    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));

    return days > 0 ? days : 0;
  };

  const getDutiesLeft = () => {
    if (!subscription) return null;

    const maxDuties = subscription.plan?.maxDuties || subscription.maxDuties || 0;
    const dutiesCompleted = subscription.dutiesCompleted || 0;

    return Math.max(0, maxDuties - dutiesCompleted);
  };

  const formatExpiryDate = (dateString: string | null | undefined) => {
    if (!dateString || dateString.trim() === '') return null;
    try {
      // ISO format: YYYY-MM-DDTHH:mm:ss.sssZ
      if (dateString.includes('T') || /^\d{4}-/.test(dateString)) {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return null;
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        return { display: `${day}/${month}/${year}`, date };
      }
      // DD-MM-YYYY format
      const parts = dateString.split('-');
      if (parts.length === 3) {
        const [dd, mm, yyyy] = parts;
        const date = new Date(`${yyyy}-${mm}-${dd}`);
        if (isNaN(date.getTime())) return null;
        return { display: `${dd}/${mm}/${yyyy}`, date };
      }
      return null;
    } catch {
      return null;
    }
  };

  const getExpiryStatus = (dateString: string | null | undefined) => {
    if (!dateString || dateString.trim() === '') return { label: 'Not Set', color: '#999', warn: false };
    const result = formatExpiryDate(dateString);
    if (!result) return { label: 'Not Set', color: '#999', warn: false };
    const daysLeft = Math.ceil((result.date.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    const warn = daysLeft <= 90;
    return { label: result.display, color: warn ? '#dc2626' : '#16a34a', warn };
  };

  const handleDeleteAccount = async () => {
    try {
      const data = await deleteAccount();

      if (data?.logout) {
        await AsyncStorage.multiRemove(['auth-token', 'profile']);
        navigation.replace('Login');
        return;
      }

      if (data?.error) {
        showAlert(
          'Delete Account Failed', 
          data.message || 'Unable to delete account. Please try again later.',
          undefined,
          'error'
        );
        return;
      }

      await AsyncStorage.multiRemove(['auth-token', 'profile']);
      showAlert(
        'Account Deleted', 
        'Your account has been deleted successfully.',
        [
          { 
            text: 'Okay', 
            onPress: () => {
              hideAlert();
              navigation.replace('Login');
            }
          }
        ],
        'success'
      );
    } catch {
      showAlert(
        'Error', 
        'Unable to delete account. Please try again later.',
        undefined,
        'error'
      );
    }
  };

  const confirmDeleteAccount = () => {
    showAlert(
      'Delete Account',
      'Are you sure you want to permanently delete your account? This action cannot be undone.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: hideAlert,
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            hideAlert();
            await handleDeleteAccount();
          },
        },
      ],
      'warning'
    );
  };

  const excessHistory = trips
    .filter((trip) => trip.status === 'COMPLETED')
    .map((trip) => ({
      id: trip.id,
      from: trip.pickupLocation || 'Pickup',
      to: trip.dropLocation || 'Drop',
      amount: Number(trip.excessAmount ?? trip.adminCommission ?? 0),
      date: trip.completedAt || trip.actualStartTime,
    }))
    .filter((entry) => entry.amount > 0)
    .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());

  const totalExcess = excessHistory.reduce((sum, entry) => sum + entry.amount, 0);
  const languagesKnown = profile?.languagesKnown || [];

  const formatPackageDate = (value: string | null | undefined) => {
    if (!value) return '--';
    const date = new Date(value);
    if (isNaN(date.getTime())) return '--';
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const changeLanguage = async (language: string) => {
    setSelectedLanguage(language);
    const option = SUPPORTED_LANGUAGES.find((item) => item.englishName === language);
    if (option) await setLanguage(option.code);
  };
  

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
      <AppHeader />
      <ScrollView
        style={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => navigation.goBack()}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Feather name="arrow-left" size={20} color="#000" />
              <Text style={{ fontSize: 14, color: '#000', fontWeight: '600' }}>Back</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              {profile?.photo ? (
                <Image source={{ uri: profile.photo }} style={styles.image} />
              ) : (
                <Text style={styles.avatarText}>
                  {profile?.name?.charAt(0)}
                </Text>
              )}
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={styles.infoLeft}>
              <Text style={styles.name}>{profile?.name}</Text>
              <Text style={styles.phone}>{profile?.phone}</Text>
            </View>
            
            <TouchableOpacity 
              style={styles.editBtn}
              onPress={() => navigation.navigate('EditProfile', { profile })}
            >
              <Text style={styles.editText}>Edit Profile</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* STATS */}
        <View style={styles.statsContainer}>
          <View
            style={[
              styles.card,
              {
                flex: 1,
                minHeight: 90,
                justifyContent: 'center',
              },
            ]}
          >
            <View style={styles.statsRow}>
              <View style={styles.iconCircle}>
                <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <Path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </Svg>
              </View>
              <View
                style={{
                  flex: 1,
                  justifyContent: 'center',
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 12,
                    color: '#7a7a7a',
                    fontWeight: '500',
                  }}
                >
                  Total Trips
                </Text>
                <Text
                  style={{
                    fontSize: 22,
                    fontWeight: '700',
                    color: '#000',
                    marginTop: 1,
                  }}
                >
                  {trips.length}
                </Text>
              </View>
            </View>
          </View>

          <View
            style={[
              styles.card,
              {
                flex: 1,
                minHeight: 90,
                justifyContent: 'center',
              },
            ]}
          >
            <View style={styles.statsRow}>
              <View style={[styles.iconCircle, { backgroundColor: '#FBBF24' }]}>
                <Feather name="star" size={20} color="#fff" />
              </View>
              <View
                style={{
                  flex: 1,
                  justifyContent: 'center',
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 12,
                    color: '#7a7a7a',
                    fontWeight: '500',
                  }}
                >
                  Avg Rating
                </Text>
                <Text
                  style={{
                    fontSize: 22,
                    fontWeight: '700',
                    color: '#000',
                    marginTop: 1,
                  }}
                >
                  {(profile?.rating ?? 0).toFixed(1)}
                </Text>
                <Text
                  style={{
                    fontSize: 11,
                    color: '#666',
                    marginTop: 1,
                  }}
                >
                  ({profile?.rating ? 1 : 0} ratings)
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* SUBSCRIPTION */}
        <View style={styles.card}>
          <View style={styles.menuHeader}>
            <Text style={styles.sectionTitle}>Active Packages ({activeSubscriptions.length})</Text>
            <TouchableOpacity onPress={() => navigation.navigate('DriverTabs', { screen: 'PACKAGES' })}>
              <Text style={styles.menuAction}>+ Add Package</Text>
            </TouchableOpacity>
          </View>
          {activeSubscriptions.length === 0 ? (
            <View>
              <Text style={styles.emptyText}>No active package</Text>
              <TouchableOpacity
                style={[styles.planBtn, { marginTop: 10 }]}
                onPress={() => navigation.navigate('DriverTabs', { screen: 'PACKAGES' })}
              >
                <Text style={styles.planBtnText}>Make Plan</Text>
              </TouchableOpacity>
            </View>
          ) : activeSubscriptions.map((item, index) => {
            const daysLeft = item.endDate
              ? Math.max(0, Math.ceil((new Date(item.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
              : 0;
            const maxDuties = item.maxDuties ?? item.plan?.maxDuties ?? 0;
            const dutiesLeft = maxDuties > 0 ? Math.max(0, maxDuties - (item.dutiesCompleted || 0)) : null;
            return (
              <View key={item.id || index} style={[styles.optionRow, index > 0 && styles.optionDivider]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.optionTitle}>{item.plan?.name || 'Driver Package'}</Text>
                  <Text style={styles.optionSubtext}>
                    {formatPackageDate(item.startDate)} - {formatPackageDate(item.endDate)}
                  </Text>
                  <View style={styles.pillRow}>
                    <Text style={styles.greenPill}>{daysLeft} days left</Text>
                    {dutiesLeft !== null && <Text style={styles.purplePill}>{dutiesLeft} duties left</Text>}
                  </View>
                </View>
                <Text style={styles.optionBadge}>{item.paymentMethod || 'N/A'}</Text>
              </View>
            );
          })}
        </View>

        {/* PACKAGE BILLS */}
        <View style={styles.card}>
          <View style={styles.menuHeader}>
            <Text style={styles.sectionTitle}>Package Bills ({packageBills.length})</Text>
          </View>
          {packageBills.length === 0 ? (
            <Text style={styles.emptyText}>No package bills</Text>
          ) : packageBills.map((bill) => (
            <TouchableOpacity key={bill.id} style={styles.optionRow} onPress={() => setSelectedBill(bill)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.optionTitle}>{bill.plan?.name || 'Driver Package'}</Text>
                <Text style={styles.optionSubtext}>
                  {bill.billNumber || `REC-${String(bill.id || '').slice(-4).toUpperCase()}`} · {formatPackageDate(bill.startDate)}
                </Text>
              </View>
              <Text style={styles.optionAmount}>
                ₹{Number(bill.paidAmount ?? bill.amount ?? 0).toLocaleString('en-IN')}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <PackageBillModal
          bill={selectedBill}
          driverName={profile?.name}
          driverPhone={profile?.phone}
          onClose={() => setSelectedBill(null)}
        />

        {/* EXCESS AMOUNT HISTORY */}
        <View style={styles.card}>
          <View style={styles.menuHeader}>
            <Text style={styles.sectionTitle}>Excess Amount History</Text>
            <Text style={styles.optionSubtext}>{excessHistory.length} ride(s)</Text>
          </View>
          <View style={styles.excessTotal}>
            <Text style={styles.excessLabel}>Total Excess</Text>
            <Text style={styles.excessAmount}>₹{Math.round(totalExcess)}</Text>
          </View>
          {excessHistory.length === 0 ? (
            <Text style={styles.emptyText}>No excess amount recorded yet</Text>
          ) : excessHistory.map((entry) => (
            <View key={entry.id} style={styles.optionRow}>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={2} style={styles.optionTitle}>{entry.from} → {entry.to}</Text>
              </View>
              <Text style={styles.excessAmount}>₹{Math.round(entry.amount)}</Text>
            </View>
          ))}
        </View>

        {/* DOCUMENTS */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Documents</Text>

          <View style={styles.infoRow}>
            <Text style={styles.label}>License</Text>
            <Text style={styles.rowValue}>{profile?.licenseNo || 'Not set'}</Text>
          </View>
          <View style={[styles.infoRow, { marginTop: 10 }]}>
            <Text style={styles.label}>Aadhar</Text>
            <Text style={styles.rowValue}>{profile?.aadharNo || 'Not set'}</Text>
          </View>
          <View style={[styles.infoRow, { marginTop: 10 }]}>
            <Text style={styles.label}>Current Address</Text>
            <Text style={styles.rowValue}>{profile?.currentAddress || 'Not set'}</Text>
          </View>
          <View style={[styles.infoRow, { marginTop: 10 }]}>
            <Text style={styles.label}>Permanent Address</Text>
            <Text style={styles.rowValue}>{profile?.permanentAddress || 'Not set'}</Text>
          </View>
        </View>

        {/* LANGUAGES KNOWN */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Languages Known</Text>
          {languagesKnown.length === 0 ? (
            <Text style={styles.emptyText}>No languages added</Text>
          ) : (
            <View style={styles.languageChips}>
              {languagesKnown.map((language: string) => (
                <Text key={language} style={styles.languageChip}>{language}</Text>
              ))}
            </View>
          )}
        </View>

        {/* PAYMENT */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Payment & Contact</Text>

          <View style={styles.infoRow}>
            <Text style={styles.label}>Gpay/PhonePe number</Text>
            <Text style={styles.rowValue}>{profile?.gpayNo || profile?.phonepeNo || 'Not set'}</Text>
          </View>
        </View>

        {/* ALT PHONES */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Alternate Phones</Text>

          {(() => {
            const alts = [
              profile?.alternateMobile1,
              profile?.alternateMobile2,
              profile?.alternateMobile3,
              profile?.alternateMobile4,
            ].filter(Boolean);

            if (!alts.length) return <Text style={styles.label}>None</Text>;
            return alts.map((p, i) => (
              <View key={i} style={[styles.infoRow, { marginTop: i > 0 ? 10 : 0 }]}>
                <Text style={styles.label}>Phone {i + 1}</Text>
                <Text style={styles.rowValue}>{p}</Text>
              </View>
            ));
          })()}
        </View>

        {/* DOCUMENT STATUS */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Uploads</Text>

          <View style={styles.docGrid}>
            {[
              { label: 'Photo', uri: profile?.photo },
              { label: 'Driving License', uri: profile?.dlPhoto, expiry: profile?.licenseExpiryDate },
              { label: 'PAN Card', uri: profile?.panPhoto },
              { label: 'Aadhar Card', uri: profile?.aadharPhoto },
              { label: 'Police Verification', uri: profile?.policeVerificationPhoto, expiry: profile?.policeVerificationExpiryDate },
            ].map((doc, i) => (
              <View key={i} style={styles.docBox}>
                <Text style={styles.docLabel}>{doc.label}</Text>
                {doc.uri ? (
                  <Image source={{ uri: doc.uri }} style={styles.docImage} resizeMode="cover" />
                ) : (
                  <View style={styles.docMissing}>
                    <Text style={{ color: '#999', fontSize: 12 }}>Not Uploaded</Text>
                  </View>
                )}
                {'expiry' in doc && (() => {
                  const status = getExpiryStatus(doc.expiry);
                  return (
                    <Text style={styles.expiryText}>
                      Expiry: <Text style={{ color: status.color }}>{status.label}</Text>
                      {status.warn ? <Text style={{ color: '#dc2626', fontSize: 10 }}> (Expiring soon)</Text> : null}
                    </Text>
                  );
                })()}
              </View>
            ))}
          </View>
          <Text style={styles.uploadNote}>Note: Document uploaded successfully. Admin will verify it shortly.</Text>
        </View>

        {/* SETTINGS & LANGUAGE */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('profile.settings', 'Settings & Language')}</Text>
          <View style={styles.languageChips}>
            {['English', 'Tamil', 'Hindi', 'Telugu', 'Kannada', 'Malayalam'].map((language) => (
              <TouchableOpacity
                key={language}
                style={[styles.languageOption, selectedLanguage === language && styles.languageOptionActive]}
                onPress={() => changeLanguage(language)}
              >
                <Text style={[styles.languageOptionText, selectedLanguage === language && styles.languageOptionTextActive]}>
                  {language}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Delete Account Button at Bottom */}
        <View style={styles.bottomContainer}>
          <TouchableOpacity 
            style={styles.bottomDeleteBtn}
            onPress={confirmDeleteAccount}
          >
            <Text style={styles.bottomDeleteText}>Delete Account</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <CustomAlert
        visible={alertInfo.visible}
        title={alertInfo.title}
        message={alertInfo.message}
        type={alertInfo.type}
        buttons={alertInfo.buttons}
      />
    </SafeAreaView>
  );
};

export default ProfileScreen;
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },

  header: {
    padding: 20,
  },

  backBtn: {
    position: 'absolute',
    top: 20,
    left: 20,
    zIndex: 10,
  },

  avatarContainer: {
    alignItems: 'center',
    marginBottom: 15,
  },

  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#ccc',
    justifyContent: 'center',
    alignItems: 'center',
  },

  avatarText: {
    fontSize: 28,
    fontWeight: 'bold',
  },

  image: {
    width: '100%',
    height: '100%',
    borderRadius: 40,
  },

  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  infoLeft: {
    flex: 1,
  },

  name: {
    color: '#000',
    fontSize: 18,
    fontWeight: 'bold',
  },

  phone: {
    color: '#666',
    marginTop: 4,
  },

  editBtn: {
    backgroundColor: '#333',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },

  editText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },

  bottomContainer: {
    marginTop: 20,
    marginBottom: 30,
    paddingHorizontal: 10,
  },

  bottomDeleteBtn: {
    backgroundColor: '#dc2626',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    minWidth: 120,
  },

  bottomDeleteText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },



  card: {
    backgroundColor: '#fff',
    padding: 12,
    marginVertical: 8,
    marginHorizontal: 10,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: {
      width: 0,
      height: 1,
    },
    elevation: 2,
  },

  sectionTitle: {
    fontWeight: 'bold',
    marginBottom: 10,
  },

  label: {
    color: '#888',
  },

  rowCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  rowValue: {
    color: '#444',
    fontSize: 15,
    fontWeight: 'bold',
  },

  value: {
    fontSize: 18,
    fontWeight: 'bold',
  },

  subText: {
    color: '#666',
  },

  paymentBadge: {
    backgroundColor: '#f9fafb',
    borderColor: '#bfdbfe',
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },

  paymentBadgeText: {
    color: '#4b5563',
    fontSize: 12,
    fontWeight: 'bold',
  },

  noPlanContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 12,
  },

  noPlanText: {
    color: '#000',
    fontSize: 18,
    fontWeight: 'bold',
  },

  planBtn: {
    backgroundColor: '#000',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignSelf: 'center',
  },

  planBtnText: {
    color: '#fff',
    fontWeight: 'bold',
  },

  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    flexShrink: 0,
  },

  warningIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#9ca3af',
    justifyContent: 'center',
    alignItems: 'center',
  },

  planRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 5,
  },

  daysBadge: {
    backgroundColor: '#d1fae5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },

  daysText: {
    color: '#065f46',
    fontSize: 12,
    fontWeight: 'bold',
  },

  dutiesBadge: {
    backgroundColor: '#F3E8FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    marginLeft: 8,
  },

  dutiesText: {
    color: '#A855F7',
    fontWeight: '700',
    fontSize: 13,
  },

  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    marginTop: 10,
    gap: 10,
  },
  expiryText: {
    fontSize: 10,
    color: '#888',
    marginTop: 4,
  },
  uploadNote: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 12,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  docGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  
  docBox: {
    width: '48%',
    marginBottom: 15,
  },

  docLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 6,
    fontWeight: 'bold',
  },

  docImage: {
    width: '100%',
    height: 100,
    borderRadius: 8,
    backgroundColor: '#eee',
  },

  docMissing: {
    width: '100%',
    height: 100,
    borderRadius: 8,
    backgroundColor: '#f9f9f9',
    borderWidth: 1,
    borderColor: '#ddd',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  menuAction: {
    color: '#2563eb',
    fontSize: 12,
    fontWeight: '700',
  },
  emptyText: {
    color: '#888',
    fontSize: 12,
    marginTop: 4,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  optionDivider: {
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  optionTitle: {
    color: '#111',
    fontSize: 13,
    fontWeight: '700',
  },
  optionSubtext: {
    color: '#777',
    fontSize: 11,
    marginTop: 3,
  },
  optionBadge: {
    color: '#2563eb',
    backgroundColor: '#eff6ff',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 10,
    fontWeight: '700',
  },
  optionAmount: {
    color: '#111',
    fontSize: 13,
    fontWeight: '800',
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  greenPill: {
    color: '#047857',
    backgroundColor: '#ecfdf5',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
    fontSize: 10,
    fontWeight: '700',
  },
  purplePill: {
    color: '#7e22ce',
    backgroundColor: '#faf5ff',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
    fontSize: 10,
    fontWeight: '700',
  },
  excessTotal: {
    backgroundColor: '#fff7ed',
    borderWidth: 1,
    borderColor: '#fed7aa',
    borderRadius: 8,
    padding: 10,
  },
  excessLabel: {
    color: '#ea580c',
    fontSize: 10,
    fontWeight: '700',
  },
  excessAmount: {
    color: '#ea580c',
    fontSize: 16,
    fontWeight: '800',
  },
  languageChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  languageChip: {
    color: '#fff',
    backgroundColor: '#0B192C',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    fontWeight: '700',
  },
  languageOption: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  languageOptionActive: {
    backgroundColor: '#0B192C',
    borderColor: '#0B192C',
  },
  languageOptionText: {
    color: '#444',
    fontSize: 12,
    fontWeight: '700',
  },
  languageOptionTextActive: {
    color: '#fff',
  },
});
