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
import { resetPassword } from '../api/auth';
import CustomAlert from '../components/CustomAlert';

const ResetPasswordScreen = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { phone } = route.params;

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState({ visible: false, title: '', message: '' });

  const showModal = (title: string, message: string) => setModal({ visible: true, title, message });
  const hideModal = () => {
    const wasSuccess = modal.title === 'Success';
    setModal({ visible: false, title: '', message: '' });
    
    // If it was a success modal, navigate to login
    if (wasSuccess) {
      navigation.reset({
        index: 0,
        routes: [{ name: 'Login' }],
      });
    }
  };

  const handleResetPassword = async () => {
    if (!password || !confirmPassword) {
      showModal('Required', 'Please enter and confirm your new password.');
      return;
    }

    if (password.length < 6) {
      showModal('Invalid', 'Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      showModal('Mismatch', 'Passwords do not match. Please try again.');
      return;
    }

    setLoading(true);

    try {
      // Call the reset-password API
      const data = await resetPassword(phone, password);
      console.log('Reset password response:', data);

      console.log('Reset password API response:', data);
      
      if (data.ok || data.success) {
        showModal('Success', 'Password reset successfully! You can now login.');
      } else {
        let errorMessage = data.message || data.error || 'Failed to reset password';
        
        // Show more detailed error information
        if (data.status === 400) {
          errorMessage = 'Invalid request. Please check your password meets requirements.';
        } else if (data.status === 404) {
          errorMessage = 'Account not found. Please check the phone number.';
        } else if (data.status === 500) {
          errorMessage = 'Server error. Please try again later.';
        } else if (data.rawResponse && data.rawResponse.includes('<html')) {
          errorMessage = 'Server returned error page. Please try again later.';
        }
        
        // Hide internal database/server errors from the user
        if (errorMessage.toLowerCase().includes('prisma') || data.status >= 500) {
          errorMessage = 'An unexpected server error occurred. Please try again later.';
        }

        showModal('Error', errorMessage);
      }
    } catch (error: any) {
      console.error("RESET PASSWORD ERROR:", error);
      const isNetworkError = error?.message?.toLowerCase().includes('fetch') || error?.message?.toLowerCase().includes('network');
      const errorTitle = isNetworkError ? 'Network Error' : 'Error';
      showModal(errorTitle, error?.message || 'An unexpected error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ImageBackground
      source={{
        uri: 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7',
      }}
      style={styles.background}
      resizeMode="cover"
      blurRadius={3}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.overlay}>
          <Text style={styles.logo}>SNP</Text>

          <View style={styles.card}>
            {/* Back Button */}
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.backButton}
            >
              <Feather name="arrow-left" size={24} color="#000" />
              <Text style={styles.backText}>Back to OTP</Text>
            </TouchableOpacity>

            <Text style={styles.title}>Reset Password</Text>
            <Text style={styles.subtitle}>
              Create a new password for your account.
            </Text>

            <Text style={styles.label}>NEW PASSWORD</Text>
            <View style={styles.passwordWrapper}>
              <TextInput
                style={styles.passwordInput}
                placeholder="••••••••"
                placeholderTextColor="#999"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
              />
              {password.length > 0 && (
                <TouchableOpacity onPress={() => setShowPassword(p => !p)} style={styles.eyeButton}>
                  <Feather name={showPassword ? 'eye' : 'eye-off'} size={20} color="#C0C0C0" />
                </TouchableOpacity>
              )}
            </View>

            <Text style={styles.label}>CONFIRM PASSWORD</Text>
            <View style={styles.passwordWrapper}>
              <TextInput
                style={styles.passwordInput}
                placeholder="••••••••"
                placeholderTextColor="#999"
                secureTextEntry={!showConfirmPassword}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
              />
              {confirmPassword.length > 0 && (
                <TouchableOpacity onPress={() => setShowConfirmPassword(p => !p)} style={styles.eyeButton}>
                  <Feather name={showConfirmPassword ? 'eye' : 'eye-off'} size={20} color="#C0C0C0" />
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              style={[styles.button, (!password || !confirmPassword || loading) && styles.disabledButton]}
              onPress={handleResetPassword}
              disabled={!password || !confirmPassword || loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Reset Password</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      <CustomAlert
        visible={modal.visible}
        title={modal.title}
        message={modal.message}
        onClose={hideModal}
      />
    </ImageBackground>
  );
};

export default ResetPasswordScreen;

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
    color: '#fff',
    fontSize: 28,
    fontWeight: 'bold',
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
    fontSize: 14,
    fontWeight: 'bold',
    color: '#000',
    marginLeft: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  subtitle: {
    color: '#666',
    marginBottom: 20,
  },
  label: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#888',
    marginTop: 10,
  },
  passwordWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f1f1',
    borderRadius: 10,
    marginTop: 6,
  },
  passwordInput: {
    flex: 1,
    padding: 15,
  },
  eyeButton: {
    paddingHorizontal: 12,
  },
  button: {
    backgroundColor: '#000',
    padding: 16,
    borderRadius: 14,
    marginTop: 20,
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