import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import CustomAlert from '../components/CustomAlert';
import { verifyOTPOnly, sendOTP } from '../api/auth';

export default function VerifyOTPScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { phone } = route.params;

  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState({
    visible: false,
    title: '',
    message: '',
  });

  const showModal = (title: string, message: string) => {
    setModal({
      visible: true,
      title,
      message,
    });
  };

  const handleVerifyOTP = async () => {
    if (otp.length !== 6) {
      showModal('Invalid', 'Please enter a valid 6-digit OTP.');
      return;
    }

    setLoading(true);

    try {
      const res = await verifyOTPOnly(phone, otp);

      if (res.success || res.ok || res.verified) {
        navigation.replace('ResetPassword', {
          phone,
        });
      } else {
        showModal(
          'Error',
          res.message || 'Invalid OTP'
        );
      }
    } catch (e: any) {
      showModal(
        'Error',
        e.message || 'Verification failed'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    try {
      const res = await sendOTP(phone);
      if (res.success || res.ok) {
        showModal('Success', 'OTP resent successfully');
      } else {
        showModal('Error', res.message || 'Failed to resend OTP');
      }
    } catch (error: any) {
      showModal('Error', error.message || 'Failed to resend OTP');
    }
  };

  return (
    <ImageBackground
      style={styles.background}
      source={{
        uri: 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7'
      }}
      blurRadius={3}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.overlay}>
          <Text style={styles.logo}>SNP</Text>

          <View style={styles.card}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
            >
              <Feather
                name="arrow-left"
                size={22}
                color="#000"
              />
              <Text style={styles.backText}>
                Edit Number
              </Text>
            </TouchableOpacity>

            <Text style={styles.title}>
              Verify OTP
            </Text>

            <Text style={styles.subtitle}>
              Enter the 6-digit code sent to
              <Text style={{ fontWeight: 'bold' }}>
                {' +91' + phone}
              </Text>
              {' '}via WhatsApp
            </Text>

            <Text style={styles.label}>
              ONE TIME PASSWORD
            </Text>

            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              maxLength={6}
              value={otp}
              onChangeText={setOtp}
              placeholder="••••••"
              placeholderTextColor="#999"
            />

            <TouchableOpacity
              onPress={handleResendOTP}
            >
              <Text style={styles.resend}>
                Resend Code
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, (!otp || otp.length !== 6 || loading) && styles.disabledButton]}
              onPress={handleVerifyOTP}
              disabled={!otp || otp.length !== 6 || loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>
                  Verify OTP
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      <CustomAlert
        visible={modal.visible}
        title={modal.title}
        message={modal.message}
        onClose={() => setModal({
          visible: false,
          title: '',
          message: '',
        })}
      />
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  logo: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
    marginBottom: 20,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  backText: {
    marginLeft: 8,
    fontWeight: 'bold',
    color: '#000',
  },
  title: {
    fontSize: 30,
    fontWeight: 'bold',
    color: '#000',
  },
  subtitle: {
    marginTop: 8,
    color: '#666',
    fontSize: 14,
  },
  label: {
    marginTop: 20,
    fontWeight: 'bold',
    fontSize: 12,
    color: '#777',
  },
  input: {
    backgroundColor: '#f1f1f1',
    borderRadius: 10,
    padding: 18,
    marginTop: 8,
    fontSize: 22,
    letterSpacing: 10,
    textAlign: 'center',
    color: '#000',
  },
  resend: {
    marginTop: 18,
    textAlign: 'center',
    fontWeight: 'bold',
    color: '#777',
  },
  button: {
    marginTop: 30,
    backgroundColor: '#000',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#ccc',
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
});