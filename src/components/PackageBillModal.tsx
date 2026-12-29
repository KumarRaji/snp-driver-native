import React, { useState } from 'react';
import { ActivityIndicator, Alert, Modal, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Print from 'expo-print';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

const formatBillNumber = (bill: any) =>
  bill?.billNumber || `REC-${String(bill?.id || '').slice(-4).toUpperCase() || '0001'}`;

const formatDate = (value?: string) => {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const escapeHtml = (value: any) =>
  String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char] || char));

const PackageBillModal = ({
  bill,
  driverName,
  driverPhone,
  onClose,
}: {
  bill: any | null;
  driverName?: string;
  driverPhone?: string;
  onClose: () => void;
}) => {
  const [downloading, setDownloading] = useState(false);
  if (!bill) return null;

  const billNo = formatBillNumber(bill);
  const totalAmount = Number(bill.amount ?? bill.plan?.price ?? 0);
  const paidAmount = Number(bill.paidAmount ?? totalAmount);
  const remainingAmount = Number(bill.remainingAmount ?? Math.max(0, totalAmount - paidAmount));
  const status = bill.paymentStatus === 'PAID' || remainingAmount <= 0 ? 'PAID' : bill.paymentStatus || 'PARTIAL';

  const downloadBill = async () => {
    setDownloading(true);
    try {
      const html = `
        <html><body style="font-family:Arial;margin:24px;color:#111827">
          <h1 style="margin-bottom:4px">SNP Driver Package Bill</h1>
          <div>${escapeHtml(billNo)}</div>
          <hr/>
          <p><b>Driver:</b> ${escapeHtml(driverName || 'Driver Partner')}</p>
          <p><b>Phone:</b> ${escapeHtml(driverPhone || '—')}</p>
          <p><b>Package:</b> ${escapeHtml(bill.plan?.name || 'Driver Package')}</p>
          <p><b>Start Date:</b> ${escapeHtml(formatDate(bill.startDate))}</p>
          <p><b>End Date:</b> ${escapeHtml(formatDate(bill.endDate))}</p>
          <p><b>Total Amount:</b> ₹${totalAmount.toLocaleString('en-IN')}</p>
          <p><b>Amount Paid:</b> ₹${paidAmount.toLocaleString('en-IN')}</p>
          <p><b>Remaining:</b> ₹${remainingAmount.toLocaleString('en-IN')}</p>
          <p><b>Payment Method:</b> ${escapeHtml(bill.paymentMethod || 'CASH')}</p>
          <p><b>Status:</b> ${escapeHtml(status)}</p>
          ${bill.transactionId ? `<p><b>Transaction ID:</b> ${escapeHtml(bill.transactionId)}</p>` : ''}
        </body></html>`;
      const generated = await Print.printToFileAsync({ html, base64: false });
      const fileName = `${billNo}.pdf`;
      if (Platform.OS === 'android') {
        const permissions = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (!permissions.granted) return;
        const base64 = await FileSystem.readAsStringAsync(generated.uri, { encoding: FileSystem.EncodingType.Base64 });
        const uri = await FileSystem.StorageAccessFramework.createFileAsync(
          permissions.directoryUri,
          fileName,
          'application/pdf'
        );
        await FileSystem.writeAsStringAsync(uri, base64, { encoding: FileSystem.EncodingType.Base64 });
      } else {
        await Sharing.shareAsync(generated.uri, { mimeType: 'application/pdf', dialogTitle: fileName });
      }
    } catch {
      Alert.alert('Download Failed', 'Unable to download the package bill. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.headerLabel}>PACKAGE BILL</Text>
            <Text style={styles.billNumber}>{billNo}</Text>
            <Text style={styles.planName}>{bill.plan?.name || 'Driver Package'}</Text>
          </View>
          <ScrollView style={styles.body}>
            <Detail label="Driver" value={driverName || 'Driver Partner'} />
            <Detail label="Phone" value={driverPhone || '—'} />
            <Detail label="Start Date" value={formatDate(bill.startDate)} />
            <Detail label="End Date" value={formatDate(bill.endDate)} />
            <Detail label="Total Amount" value={`₹${totalAmount.toLocaleString('en-IN')}`} />
            <Detail label="Amount Paid" value={`₹${paidAmount.toLocaleString('en-IN')}`} />
            <Detail label="Remaining" value={`₹${remainingAmount.toLocaleString('en-IN')}`} />
            <Detail label="Payment Method" value={bill.paymentMethod || 'CASH'} />
            <Detail label="Status" value={status} />
            {!!bill.transactionId && <Detail label="Transaction ID" value={bill.transactionId} />}
          </ScrollView>
          <View style={styles.actions}>
            <TouchableOpacity style={styles.download} onPress={downloadBill} disabled={downloading}>
              {downloading ? <ActivityIndicator color="#fff" /> : <Text style={styles.downloadText}>Download PDF</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={styles.close} onPress={onClose}>
              <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const Detail = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.detailRow}>
    <Text style={styles.detailLabel}>{label}</Text>
    <Text style={styles.detailValue}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,.65)', justifyContent: 'center', padding: 18 },
  card: { backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden', maxHeight: '88%' },
  header: { backgroundColor: '#0B192C', padding: 20 },
  headerLabel: { color: '#93c5fd', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  billNumber: { color: '#fff', fontSize: 12, fontWeight: '800', marginTop: 5 },
  planName: { color: '#fff', fontSize: 20, fontWeight: '900', marginTop: 4 },
  body: { paddingHorizontal: 20, paddingTop: 14 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  detailLabel: { color: '#6b7280', fontSize: 11, fontWeight: '700' },
  detailValue: { color: '#111827', fontSize: 12, fontWeight: '800', flexShrink: 1, textAlign: 'right' },
  actions: { flexDirection: 'row', gap: 10, padding: 20 },
  download: { flex: 1, backgroundColor: '#0B192C', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  downloadText: { color: '#fff', fontWeight: '800' },
  close: { flex: 1, backgroundColor: '#e5e7eb', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  closeText: { color: '#374151', fontWeight: '800' },
});

export default PackageBillModal;
