import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  Modal,
  ActivityIndicator,
  Alert,
  Platform,
  Image,
} from 'react-native';
import { getTrips, handleLogoutIfRequired } from '../api/driverApi';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as FileSystem from 'expo-file-system/legacy';

const formatDateTime = (value: string) => {
  if (!value) return '';
  const d = new Date(value);
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true });
};

const formatReceiptNumber = (trip: any) => {
  if (trip?.receiptNumber) return trip.receiptNumber;
  if (trip?.bookingNo) return trip.bookingNo;
  const suffix = String(trip?.id || '').slice(-4).toUpperCase() || '0001';
  return `TRIP-${suffix}`;
};

const TripsScreen = () => {
  const [trips, setTrips] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState<any>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const navigation = useNavigation<any>();

  useFocusEffect(
    useCallback(() => {
      fetchTrips();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchTrips();
    setRefreshing(false);
  };

  const fetchTrips = async () => {
    if (isFetching) return;
    setIsFetching(true);
    try {
      const data = await getTrips();

      if (await handleLogoutIfRequired(data, navigation)) return;

      const sortedTrips = (data?.trips || []).sort((a: any, b: any) => {
        const getPriority = (status: string) => {
          if (status === 'CONFIRMED') return 1;
          if (status === 'COMPLETED') return 3;
          return 2;
        };

        const priorityDiff = getPriority(a.status) - getPriority(b.status);
        if (priorityDiff !== 0) {
          return priorityDiff;
        }

        const timeA = new Date(`${a.startDate || '1970-01-01'}T${a.startTime || '00:00'}:00`).getTime();
        const timeB = new Date(`${b.startDate || '1970-01-01'}T${b.startTime || '00:00'}:00`).getTime();

        return timeB - timeA;
      });

      setTrips(sortedTrips);
    } catch {
      setTrips([]);
    } finally {
      setIsFetching(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ONGOING':
        return '#16a34a'; // Green
      case 'CONFIRMED':
        return '#2ecc71';
      case 'COMPLETED':
        return '#3498db';
      case 'CANCELLED':
      case 'CANCELLED_BY_DRIVER':
      case 'CANCELLED_BY_CUSTOMER':
        return '#ef4444';
      default:
        return '#999';
    }
  };

  const getCancelledLabel = (trip: any) => {
    const reason = trip.cancellationReason?.toLowerCase() || '';
    if (reason.includes('driver')) return 'Cancelled by Driver';
    if (reason.includes('customer')) return 'Cancelled by Customer';
    return 'Cancelled';
  };

  const upcomingTrips = trips.filter(
    (t) => (t.status === 'CONFIRMED' || t.status === 'ONGOING') && !t.cancellationRequested
  );

  const completedTrips = trips.filter(
    (t) => t.status === 'COMPLETED'
  );

  const downloadReceipt = async (trip: any) => {
    setIsDownloading(true);
    try {
      const receiptNo = formatReceiptNumber(trip);
      const finalAmount = Number(trip.finalAmount ?? trip.estimatedCost ?? trip.estimateAmount ?? 0);
      const driverPayout = Number(trip.driverPayout ?? 0);
      const excessAmount = Number(trip.excessAmount ?? trip.adminCommission ?? 0);
      const customerName = trip.customer?.name || 'Customer';
      const customerPhone = trip.customer?.whatsappNumber || trip.customer?.phone || '';
      const driverName = trip.driver?.name || 'Driver Partner';
      const driverPhone = trip.driver?.phone || '';
      const completedStamp = trip.completedAt || trip.updatedAt || trip.actualStartTime || trip.startDate;
      const escapeHtml = (value: any) => String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');

      const html = `
        <html>
          <body style="margin:0;font-family:Arial,sans-serif;color:#111827;">
            <div style="background:#0B192C;color:white;padding:24px;">
            <img alt="MAKE CALL SNP" src="https://makecallsnp.com/makecallsnp-logo.png" style="height:36px;width:auto;object-fit:contain;margin-bottom:6px;" />
            <div style="font-size:11px;color:#93c5fd;font-weight:bold;text-transform:uppercase;letter-spacing:1px;margin-top:4px;">Trip Receipt</div>
            <div style="font-size:18px;font-weight:bold;margin-top:4px;">${escapeHtml(trip.serviceType || 'Acting Driver')}</div>
              <div style="display:flex;justify-content:space-between;align-items:end;margin-top:18px;">
                <div>
                  <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;">Total Fare</div>
                  <div style="font-size:32px;font-weight:bold;">₹${Math.round(finalAmount).toLocaleString('en-IN')}</div>
                </div>
                <div style="text-align:right;">
                  <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;">Receipt No.</div>
                  <div style="font-size:14px;font-weight:bold;">${escapeHtml(receiptNo)}</div>
                  <div style="font-size:11px;color:#cbd5e1;margin-top:5px;">${escapeHtml(formatDateTime(completedStamp))}</div>
                </div>
              </div>
            </div>
            <div style="padding:24px;border:1px solid #e5e7eb;">
              <div style="display:flex;justify-content:space-between;font-size:13px;">
                <div><div style="color:#9ca3af;font-weight:bold;font-size:10px;">CUSTOMER</div><b>${escapeHtml(customerName)}</b><br/>${escapeHtml(customerPhone)}</div>
                <div style="text-align:right;"><div style="color:#9ca3af;font-weight:bold;font-size:10px;">DRIVER</div><b>${escapeHtml(driverName)}</b><br/>${escapeHtml(driverPhone)}</div>
              </div>
              <div style="margin-top:18px;background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;padding:14px;font-size:13px;">
                <div style="color:#9ca3af;font-weight:bold;font-size:10px;">FROM</div>
                <b>${escapeHtml(trip.pickupLocation || '—')}</b>
                <div style="color:#9ca3af;font-weight:bold;font-size:10px;margin-top:10px;">TO</div>
                <b>${escapeHtml(trip.dropLocation || '—')}</b>
                ${trip.duration ? `<div style="border-top:1px solid #e5e7eb;margin-top:10px;padding-top:10px;"><b>Duration:</b> ${escapeHtml(trip.duration)}</div>` : ''}
              </div>
              <div style="border-top:1px solid #e5e7eb;margin-top:18px;padding-top:14px;font-size:14px;">
                <div style="display:flex;justify-content:space-between;font-weight:bold;">
                  <span>Total Trip Fare</span>
                  <span style="color:#047857;">₹${Math.round(finalAmount).toLocaleString('en-IN')}</span>
                </div>
                ${(driverPayout > 0 || excessAmount > 0) ? `
                  <div style="display:flex;justify-content:space-between;border-top:1px dashed #e5e7eb;margin-top:10px;padding-top:10px;font-size:12px;">
                    <span>Your Payout: <b style="color:#047857;">₹${Math.round(driverPayout)}</b></span>
                    <span>Excess: <b style="color:#ea580c;">₹${Math.round(excessAmount)}</b></span>
                  </div>` : ''}
              </div>
              <div style="margin-top:24px;text-align:center;color:#6b7280;font-size:10px;">Computer-generated receipt. No physical signature required.</div>
            </div>
          </body>
        </html>`;

      const generated = await Print.printToFileAsync({ html, base64: false });
      const fileName = `${receiptNo}.pdf`;

      if (Platform.OS === 'android') {
        const permissions = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (!permissions.granted) return;

        const base64 = await FileSystem.readAsStringAsync(generated.uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        await FileSystem.StorageAccessFramework.createFileAsync(
          permissions.directoryUri,
          fileName,
          'application/pdf'
        ).then((uri) =>
          FileSystem.writeAsStringAsync(uri, base64, {
            encoding: FileSystem.EncodingType.Base64,
          })
        );
        Alert.alert('Downloaded', `${fileName} has been saved.`);
      } else {
        const destination = `${FileSystem.documentDirectory}${fileName}`;
        await FileSystem.copyAsync({ from: generated.uri, to: destination });
        Alert.alert('Downloaded', `${fileName} has been saved in Files.`);
      }
    } catch {
      Alert.alert('Download Failed', 'Unable to download the trip receipt. Please try again.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <>
      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >

      {/* 🔥 Upcoming Section */}
      <View style={styles.titleRow}>
        <View style={styles.greenDot} />
        <Text style={styles.header}>Upcoming & Ongoing Trips</Text>
      </View>

      {upcomingTrips.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>No upcoming trips scheduled.</Text>
        </View>
      ) : (
        upcomingTrips.map((trip) => (
          <View key={trip.id} style={styles.card}>
            <View style={styles.topRow}>
              <View style={styles.tripTypeBadge}>
                <Text style={styles.tripTypeText}>
                  {trip.serviceType || trip.tripType || trip.packageType || '-'}
                </Text>
              </View>
              <Text style={[styles.status, { color: trip.cancellationRequested ? '#d97706' : getStatusColor(trip.status) }]}>
                {trip.cancellationRequested ? 'CANCELLATION PENDING' : trip.status}
              </Text>
            </View>

            {/* Timeline & Locations */}
            <View style={styles.timelineRow}>
              <View style={styles.timelineLeft}>
                <View style={styles.outerDot}><View style={styles.innerDot} /></View>
                <View style={styles.line} />
                <Feather name="map-pin" size={14} color="#000" />
              </View>
              <View style={styles.timelineRight}>
                <Text style={styles.label}>PICKUP</Text>
                <Text style={styles.location}>{trip.pickupLocation}</Text>
                <Text style={[styles.label, { marginTop: 10 }]}>DROP</Text>
                <Text style={styles.location}>{trip.dropLocation}</Text>
              </View>
            </View>

            <Text style={[styles.label, { marginTop: 10 }]}>DATE & TIME</Text>
            <Text style={styles.value}>
              {trip.startDate || 'N/A'} at {trip.startTime || 'N/A'}
            </Text>

            <Text style={[styles.label, { marginTop: 10 }]}>EST. EARNINGS</Text>
            <Text style={styles.earnings}>₹{trip.estimateAmount || 0}</Text>
          </View>
        ))
      )}

      {/* 🔥 Completed Section */}
      <Text style={[styles.header, { marginTop: 20, marginBottom: 15 }]}>Completed Trips</Text>

      {completedTrips.length === 0 ? (
        <Text style={styles.emptySmall}>No completed trips yet.</Text>
      ) : (
        completedTrips.map((trip) => (
          <View key={trip.id} style={styles.card}>

            {/* Top Row */}
            <View style={styles.topRow}>
              <View>
                <Text style={styles.startText}>
                  Start: {formatDateTime(trip.actualStartTime || `${trip.startDate}T${trip.startTime}`)}
                </Text>
                {!!trip.completedAt && (
                  <Text style={styles.endText}>
                    Ended: {formatDateTime(trip.completedAt)}
                  </Text>
                )}
              </View>
              <View style={styles.completedBadge}>
                <Text style={styles.completedText}>Completed</Text>
              </View>
            </View>

            {/* Timeline & Locations */}
            <View style={styles.timelineRow}>
              <View style={styles.timelineLeft}>
                <View style={styles.outerDot}><View style={styles.innerDot} /></View>
                <View style={styles.line} />
                <Feather name="map-pin" size={14} color="#000" />
              </View>
              <View style={styles.timelineRight}>
                <Text style={styles.label}>FROM</Text>
                <Text style={styles.location}>{trip.pickupLocation}</Text>
                <Text style={[styles.label, { marginTop: 10 }]}>TO</Text>
                <Text style={styles.location}>{trip.dropLocation}</Text>
              </View>
            </View>

            {/* Bottom Row */}
            <View style={styles.bottomRow}>
              <View>
                <View style={styles.serviceRow}>
                  <Text style={styles.serviceType}>{trip.serviceType}</Text>
                  {!!trip.duration && (
                    <View style={styles.durationBadge}>
                      <Feather name="clock" size={12} color="#666" />
                      <Text style={styles.durationText}>{trip.duration}</Text>
                    </View>
                  )}
                </View>
                {!!trip.rating && (
                  <View style={styles.ratingContainer}>
                    <Text style={styles.star}>{'★'.repeat(trip.rating)}</Text>
                    {!!trip.feedback && (
                      <Text style={styles.feedback}>"{trip.feedback}"</Text>
                    )}
                  </View>
                )}
                <TouchableOpacity
                  style={styles.viewReceiptButton}
                  onPress={() => setSelectedTrip(trip)}
                >
                  <Text style={styles.viewReceiptText}>View Receipt</Text>
                </TouchableOpacity>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.amountLabel}>FINAL AMOUNT</Text>
                <Text style={styles.amount}>₹{trip.finalAmount || trip.estimateAmount || 0}</Text>
                {(trip.finalAmount || 0) > (trip.estimateAmount || 0) && (
                  <Text style={styles.extraText}>
                    Includes ₹{(trip.finalAmount || 0) - (trip.estimateAmount || 0)} Extra
                  </Text>
                )}
              </View>
            </View>

          </View>
        ))
      )}

      </ScrollView>

      <Modal
        visible={!!selectedTrip}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setSelectedTrip(null)}
      >
        {selectedTrip && (() => {
          const finalAmount = Number(selectedTrip.finalAmount ?? selectedTrip.estimatedCost ?? selectedTrip.estimateAmount ?? 0);
          const driverPayout = Number(selectedTrip.driverPayout ?? 0);
          const excessAmount = Number(selectedTrip.excessAmount ?? selectedTrip.adminCommission ?? 0);
          const customerName = selectedTrip.customer?.name || 'Customer';
          const customerPhone = selectedTrip.customer?.whatsappNumber || selectedTrip.customer?.phone || '';
          const driverName = selectedTrip.driver?.name || 'Driver Partner';
          const driverPhone = selectedTrip.driver?.phone || '';
          const completedStamp = selectedTrip.completedAt || selectedTrip.updatedAt || selectedTrip.actualStartTime || selectedTrip.startDate;

          return (
            <View style={styles.receiptOverlay}>
              <TouchableOpacity
                activeOpacity={1}
                style={StyleSheet.absoluteFillObject}
                onPress={() => setSelectedTrip(null)}
              />
              <View style={styles.receiptContainer}>
                <View style={styles.receiptHeader}>
                  <View style={styles.receiptHeaderTop}>
                    <View style={styles.receiptTitleBlock}>
                      <Image
                        source={require('../../assets/makecallsnp-logo.png')}
                        style={styles.receiptLogo}
                        resizeMode="contain"
                      />
                      <Text style={styles.receiptBrand}>Trip Receipt</Text>
                      <Text style={styles.receiptService}>{selectedTrip.serviceType || 'Acting Driver'}</Text>
                    </View>
                    <View style={styles.receiptCompletedBadge}>
                      <Text style={styles.receiptCompletedText}>COMPLETED</Text>
                    </View>
                  </View>
                  <View style={styles.receiptHeaderBottom}>
                    <View>
                      <Text style={styles.receiptHeaderLabel}>Total Fare</Text>
                      <Text style={styles.receiptFare}>₹{Math.round(finalAmount).toLocaleString('en-IN')}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.receiptHeaderLabel}>Receipt No.</Text>
                      <Text style={styles.receiptNumber}>{formatReceiptNumber(selectedTrip)}</Text>
                    </View>
                  </View>
                </View>

                <ScrollView
                  style={styles.receiptBody}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ paddingBottom: 16 }}
                >
                  <View style={styles.receiptPeopleRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.receiptSectionLabel}>Customer</Text>
                      <Text style={styles.receiptPerson}>{customerName}</Text>
                      {!!customerPhone && <Text style={styles.receiptPhone}>{customerPhone}</Text>}
                    </View>
                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                      <Text style={styles.receiptSectionLabel}>Driver</Text>
                      <Text style={styles.receiptPerson}>{driverName}</Text>
                      {!!driverPhone && <Text style={styles.receiptPhone}>{driverPhone}</Text>}
                    </View>
                  </View>

                  <View style={styles.receiptRoute}>
                    <Text style={styles.receiptSectionLabel}>From</Text>
                    <Text style={styles.receiptLocation}>{selectedTrip.pickupLocation || '—'}</Text>
                    <Text style={[styles.receiptSectionLabel, { marginTop: 8 }]}>To</Text>
                    <Text style={styles.receiptLocation}>{selectedTrip.dropLocation || '—'}</Text>
                    <View style={styles.receiptInfoRow}>
                      <Text style={styles.receiptInfoLabel}>Completed On</Text>
                      <Text style={styles.receiptInfoValue}>{formatDateTime(completedStamp)}</Text>
                    </View>
                    {!!selectedTrip.duration && (
                      <View style={styles.receiptInfoRow}>
                        <Text style={styles.receiptInfoLabel}>Duration</Text>
                        <Text style={styles.receiptInfoValue}>{selectedTrip.duration}</Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.receiptFareBreakdown}>
                    <View style={styles.receiptInfoRow}>
                      <Text style={styles.receiptFareLabel}>Total Trip Fare</Text>
                      <Text style={styles.receiptFareValue}>₹{Math.round(finalAmount).toLocaleString('en-IN')}</Text>
                    </View>
                    {(driverPayout > 0 || excessAmount > 0) && (
                      <View style={styles.receiptInfoRow}>
                        <Text style={styles.receiptPayout}>Your Payout: ₹{Math.round(driverPayout)}</Text>
                        <Text style={styles.receiptExcess}>Excess: ₹{Math.round(excessAmount)}</Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.receiptActions}>
                    <TouchableOpacity
                      style={styles.receiptDownloadButton}
                      onPress={() => downloadReceipt(selectedTrip)}
                      disabled={isDownloading}
                    >
                      {isDownloading ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <>
                          <Feather name="download" size={14} color="#fff" />
                          <Text style={styles.receiptDownloadText}>Download</Text>
                        </>
                      )}
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.receiptCloseButton}
                      onPress={() => setSelectedTrip(null)}
                    >
                      <Text style={styles.receiptCloseText}>Close</Text>
                    </TouchableOpacity>
                  </View>
                </ScrollView>
              </View>
            </View>
          );
        })()}
      </Modal>
    </>
  );
};

export default TripsScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F4F4',
    paddingHorizontal: 15,
  },

  header: {
    fontSize: 18,
    fontWeight: 'bold',
  },

  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 15,
  },
  greenDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#22c55e',
    marginRight: 8,
    shadowColor: '#22c55e',
    shadowOpacity: 0.6,
    shadowRadius: 4,
    elevation: 4,
  },

  emptyBox: {
    backgroundColor: '#eee',
    padding: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  emptyText: {
    color: '#777',
    fontSize: 14,
  },
  emptySmall: {
    color: '#999',
    fontSize: 13,
    marginTop: 10,
    textAlign: 'center',
  },

  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 15,

    // iOS shadow
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },

    // Android
    elevation: 3,
  },

  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  tripTypeBadge: {
    backgroundColor: '#000',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 4,
  },
  tripTypeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },

  status: {
    fontWeight: 'bold',
    fontSize: 13,
  },

  label: {
    fontSize: 11,
    color: '#888',
  },

  location: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 2,
  },

  value: {
    fontSize: 14,
    marginTop: 2,
    fontWeight: 'bold',
  },

  earnings: {
    fontSize: 16,
    fontWeight: 'bold',
    marginTop: 2,
  },

  date: {
    fontSize: 12,
    color: '#777',
    fontWeight: '600',
  },

  completedBadge: {
    backgroundColor: '#e6f9ed',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },

  completedText: {
    color: '#16a34a',
    fontSize: 11,
    fontWeight: 'bold',
  },

  cancelledBadge: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },

  cancelledText: {
    color: '#b91c1c',
    fontSize: 11,
    fontWeight: 'bold',
  },

  pendingBadge: {
    backgroundColor: '#fff7ed',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },

  pendingText: {
    color: '#c2410c',
    fontSize: 11,
    fontWeight: 'bold',
  },

  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    paddingTop: 10,
  },

  type: {
    fontSize: 12,
    color: '#555',
  },

  amount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#16a34a',
  },

  startText: { fontSize: 12, color: '#666', fontWeight: '700' },
  endText: { fontSize: 12, color: '#16a34a', fontWeight: '700', marginTop: 2 },
  serviceRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  serviceType: { fontSize: 13, color: '#555', marginRight: 8 },
  durationBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f3f4f6', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  durationText: { marginLeft: 4, fontSize: 11, color: '#666' },
  amountLabel: { fontSize: 10, color: '#888', fontWeight: '700' },
  extraText: { color: '#dc2626', fontSize: 10, marginTop: 4, fontWeight: '600' },
  viewReceiptButton: {
    marginTop: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#0B192C',
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  viewReceiptText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  ratingContainer: { marginTop: 4 },
  star: { color: '#FBBF24', fontSize: 16 },
  feedback: { color: '#666', fontStyle: 'italic', fontSize: 12, marginTop: 2 },

  timelineRow: {
    flexDirection: 'row',
    marginTop: 12,
  },
  timelineLeft: {
    alignItems: 'center',
    marginRight: 10,
    paddingTop: 4,
  },
  timelineRight: {
    flex: 1,
  },
  outerDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#000',
  },
  line: {
    width: 2,
    flex: 1,
    backgroundColor: '#666',
    marginVertical: 6,
    borderRadius: 2,
  },
  receiptOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  receiptContainer: {
    width: '100%',
    maxHeight: '88%',
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
  },
  receiptHeader: {
    backgroundColor: '#0B192C',
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  receiptHeaderTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  receiptTitleBlock: {
    flex: 1,
  },
  receiptLogo: {
    width: 150,
    height: 34,
    marginBottom: 4,
  },
  receiptBrand: {
    color: '#93c5fd',
    fontSize: 10,
    fontWeight: '800',
  },
  receiptService: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 4,
  },
  receiptCompletedBadge: {
    borderWidth: 1,
    borderColor: '#6ee7b7',
    backgroundColor: 'rgba(16,185,129,0.2)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  receiptCompletedText: {
    color: '#a7f3d0',
    fontSize: 9,
    fontWeight: '800',
  },
  receiptHeaderBottom: {
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  receiptHeaderLabel: {
    color: '#94a3b8',
    fontSize: 9,
    fontWeight: '700',
  },
  receiptFare: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '900',
  },
  receiptNumber: {
    color: '#e2e8f0',
    fontSize: 11,
    fontWeight: '700',
  },
  receiptBody: {
    maxHeight: 430,
    paddingHorizontal: 18,
    paddingTop: 16,
  },
  receiptPeopleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  receiptSectionLabel: {
    color: '#9ca3af',
    fontSize: 9,
    fontWeight: '800',
  },
  receiptPerson: {
    color: '#111827',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 3,
  },
  receiptPhone: {
    color: '#6b7280',
    fontSize: 11,
    marginTop: 2,
  },
  receiptRoute: {
    marginTop: 14,
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    padding: 12,
  },
  receiptLocation: {
    color: '#111827',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  receiptInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    paddingTop: 8,
    marginTop: 8,
  },
  receiptInfoLabel: {
    color: '#6b7280',
    fontSize: 11,
  },
  receiptInfoValue: {
    color: '#111827',
    fontSize: 11,
    fontWeight: '700',
  },
  receiptFareBreakdown: {
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    marginTop: 14,
    paddingTop: 10,
  },
  receiptFareLabel: {
    color: '#111827',
    fontSize: 13,
    fontWeight: '800',
  },
  receiptFareValue: {
    color: '#047857',
    fontSize: 14,
    fontWeight: '900',
  },
  receiptPayout: {
    color: '#047857',
    fontSize: 11,
    fontWeight: '700',
  },
  receiptExcess: {
    color: '#ea580c',
    fontSize: 11,
    fontWeight: '700',
  },
  receiptActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
  },
  receiptDownloadButton: {
    width: '48%',
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0B192C',
    borderRadius: 10,
  },
  receiptDownloadText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },
  receiptCloseButton: {
    width: '48%',
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingVertical: 11,
  },
  receiptCloseText: {
    color: '#1f2937',
    fontSize: 12,
    fontWeight: '800',
  },

});