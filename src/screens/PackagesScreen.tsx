import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Modal,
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
  const [activePlan, setActivePlan] = useState<any>(null);
  const [isFetching, setIsFetching] = useState(false);
  const [alertInfo, setAlertInfo] = useState({ visible: false, title: '', message: '', type: 'info' as const, buttons: [] as any[] });
  const navigation = useNavigation<any>();

  const showAlert = (title: string, message: string, buttons: any[] = [], type: 'info' | 'success' | 'error' | 'warning' = 'info') => setAlertInfo({ visible: true, title, message, buttons, type: type as 'info' });
  const hideAlert = () => setAlertInfo({ ...alertInfo, visible: false });

  useEffect(() => {
    fetchPackages();
    fetchActivePlan();
  }, []);

  const fetchPackages = async () => {
    if (isFetching) return;
    setIsFetching(true);
    try {
      const data = await getPackages();
      if (await handleLogoutIfRequired(data, navigation)) return;
      const normalizedPackages = (data.packages || []).map((pkg: any) => ({
        ...pkg,
        category:
          pkg.category ||
          pkg.plan?.category ||
          pkg.package?.category ||
          pkg.type ||
          '',
      }));
      setPackages(normalizedPackages);
    } finally {
      setIsFetching(false);
    }
  };

  const fetchActivePlan = async () => {
    try {
      const data = await getActiveSubscription();
      if (await handleLogoutIfRequired(data, navigation)) return;
      setActivePlan(data);
    } catch {
    }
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
    try {
      setLoading(true);

      const res = await purchaseSubscription(
        selectedPackage.id, // ⚠️ IMPORTANT: Maps to what your backend expects
        method
      );

      if (await handleLogoutIfRequired(res, navigation)) return;

      if (res?.error || res?.success === false) {
        showAlert('Error', res.error || res.message || 'Payment Failed ❌');
        return;
      }

      // Refresh active plan (with 1-second delay for backend to sync)
      await new Promise(resolve => setTimeout(resolve, 1000));
      const updated = await getActiveSubscription();
      setActivePlan(updated);

      closeModal();

      showAlert('Success', 'Subscription Activated Successfully ✅', [
        {
          text: 'OK',
          onPress: () => {
            hideAlert();
            navigation.navigate('REQUESTS');
          },
        },
      ], 'success');
    } catch {
      showAlert('Error', 'Payment Failed ❌');
    } finally {
      setLoading(false);
    }
  };

  const getDaysLeft = () => {
    if (!activePlan?.endDate) return 0;

    const diff =
      new Date(activePlan.endDate).getTime() - new Date().getTime();

    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  };

  const PACKAGE_CATEGORIES = [
    'All',
    'Silver',
    'Gold',
    'Platinum',
    'Diamond',
  ];
  const filteredPackages = packages.filter((pkg) => {
    if (selectedCategory === 'All') {
      return true;
    }

    const packageCategory = String(pkg.category || '')
      .trim()
      .toLowerCase();
    const selected = selectedCategory.trim().toLowerCase();

    return packageCategory === selected;
  });

  return (
    <View style={{ flex: 1 }}>
      
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Driver Packages</Text>
          <Text style={styles.subtitle}>
            Choose a plan to start accepting rides.
          </Text>
        </View>

        {/* Package Categories */}
        <View style={styles.categoryContainer}>
          {PACKAGE_CATEGORIES.map((category) => (
            <TouchableOpacity
              key={category}
              style={[
                styles.categoryButton,
                selectedCategory === category && styles.categoryButtonActive,
              ]}
              onPress={() => setSelectedCategory(category)}
            >
              <Text
                style={[
                  styles.categoryText,
                  selectedCategory === category && styles.categoryTextActive,
                ]}
              >
                {category}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Packages */}
        {filteredPackages.map((pkg) => {
          const daysLeft = getDaysLeft();

          const planId =
            activePlan?.plan?.id || activePlan?.planId || activePlan?.subscriptionPlanId;

          const isActive =
            planId === pkg.id &&
            (activePlan?.status === 'ACTIVE' || activePlan?.status === 'SUCCESS') &&
            daysLeft > 0;

          const hasActivePlan =
            (activePlan?.status === 'ACTIVE' || activePlan?.status === 'SUCCESS') &&
            daysLeft > 0;

          const isDisabled = hasActivePlan && !isActive;

          return (
            <View
              key={pkg.id}
              style={[
                styles.card,
                isActive && styles.activeCard,
                isDisabled && { opacity: 0.5 },
              ]}
            >
              
              {/* 🔥 CURRENT PLAN BADGE */}
              {isActive && (
                <View style={styles.currentBadge}>
                  <Text style={styles.currentBadgeText}>CURRENT PLAN</Text>
                </View>
              )}

            <Text style={styles.packageTitle}>
              {pkg.category ? `${pkg.category} ` : ''}₹{pkg.price}
            </Text>

            <Text style={styles.packageName}>
              {pkg.name}
              <Text style={styles.packageDuration}>
                {' · '}{pkg.duration} days
              </Text>
            </Text>

            <Text style={styles.desc}>
              {pkg.description || 'Mini 4 hour Rs.400–450, Extra per hour Rs.80–90'}
            </Text>

            {/* BUTTON */}
            <Text style={styles.paymentNote}>One time payment • Non-Refundable</Text>
            <TouchableOpacity
              style={[
                styles.button,
                (isActive || isDisabled) && styles.activeButton,
              ]}
              disabled={isActive || isDisabled}
              onPress={() => openPaymentModal(pkg)}
            >
              <Text
                style={[
                  styles.buttonText,
                  (isActive || isDisabled) && styles.activeButtonText,
                ]}
              >
                {isActive ? 'Active' : 'Choose Package & Pay'}
              </Text>
            </TouchableOpacity>

            </View>
          );
        })}
      </ScrollView>

      {/* 🔥 Payment Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
      >
        <View style={styles.overlay}>
          <View style={styles.modal}>

            <Text style={styles.modalTitle}>Select Payment Method</Text>

            {selectedPackage && (
              <>
                <Text style={styles.modalPackageTitle}>
                  {selectedPackage.category ? `${selectedPackage.category} ` : ''}₹{selectedPackage.price}
                </Text>
                <Text style={styles.modalSub}>
                  {selectedPackage.name}
                  <Text style={styles.modalDuration}>
                    {' · '}{selectedPackage.duration} days
                  </Text>
                </Text>
                <Text style={styles.modalHint}>
                  Choose how you want to pay
                </Text>
              </>
            )}

            {/* Cash */}
            <TouchableOpacity
              style={[styles.payButton, styles.cashButton]}
              onPress={() => handlePayment('CASH')}
              disabled={loading}
            >
              <View style={styles.payButtonContent}>
                <Text style={styles.paymentIcon}>💵</Text>
                <Text style={styles.payText}>{loading ? 'Processing...' : 'Cash'}</Text>
              </View>
            </TouchableOpacity>

            {/* UPI */}
            <TouchableOpacity
              style={[styles.payButton, styles.upiButton]}
              onPress={() => handlePayment('UPI')}
              disabled={loading}
            >
              <View style={styles.payButtonContent}>
                <Text style={styles.paymentIcon}>💬</Text>
                <Text style={styles.payText}>{loading ? 'Processing...' : 'UPI'}</Text>
              </View>
            </TouchableOpacity>

            {/* Cancel */}
            <TouchableOpacity onPress={closeModal}>
              <Text style={styles.cancel}>Cancel</Text>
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

export default PackagesScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    paddingHorizontal: 15,
  },

  header: {
    marginTop: 10,
    marginBottom: 15,
    alignItems: 'center',
  },

  title: {
    fontSize: 22,
    fontWeight: 'bold',
  },

  subtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 5,
  },

  categoryContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginBottom: 18,
  },

  categoryButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e5e5e5',
  },

  categoryButtonActive: {
    backgroundColor: '#000',
    borderColor: '#000',
  },

  categoryText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
  },

  categoryTextActive: {
    color: '#fff',
    fontWeight: '700',
  },

  card: {
    backgroundColor: '#fff',
    padding: 18,
    marginBottom: 20,
    borderRadius: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },

  activeCard: {
    borderWidth: 2,
    borderColor: '#000',
  },

  packageTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111',
  },

  packageName: {
    fontSize: 13,
    color: '#666',
    marginTop: 4,
  },

  packageDuration: {
    color: '#999',
    fontWeight: '400',
  },

  desc: {
    fontSize: 13,
    color: '#777',
    marginTop: 8,
    marginBottom: 12,
  },

  paymentNote: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#888',
    textAlign: 'center',
    marginBottom: 6,
  },

  button: {
    backgroundColor: '#000',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },

  currentBadge: {
    position: 'absolute',
    top: -12,
    left: '50%',
    transform: [{ translateX: -60 }],
    backgroundColor: '#000',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 20,
    zIndex: 10,
  },

  currentBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },

  activeButton: {
    backgroundColor: '#e5e5e5',
  },

  buttonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 15,
  },

  activeButtonText: {
    color: '#888',
  },

  /* 🔥 Modal Styles */
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },

  modal: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 22,
  },

  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 12,
  },

  modalPackageTitle: {
    fontSize: 16,
    fontWeight: '400',
    color: '#333',
    marginBottom: 4,
  },

  modalSub: {
    fontSize: 15,
    color: '#555',
    marginBottom: 6,
  },

  modalDuration: {
    color: '#999',
  },

  modalHint: {
    fontSize: 13,
    color: '#777',
    marginBottom: 18,
  },

  payButton: {
    width: '100%',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },

  cashButton: {
    backgroundColor: '#22c55e',
  },

  upiButton: {
    backgroundColor: '#3b82f6',
  },

  payButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  paymentIcon: {
    fontSize: 22,
    marginRight: 10,
  },

  payText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },

  cancel: {
    textAlign: 'center',
    marginTop: 10,
    color: '#666',
  },
});