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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { driverLogin } from '../api/auth';
import CustomAlert from '../components/CustomAlert';
import { Feather } from '@expo/vector-icons';
import { resetLogoutFlag } from '../api/driverApi';

const LoginScreen = () => {
    const navigation = useNavigation<any>();

    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [modal, setModal] = useState({ visible: false, title: '', message: '' });

    const showModal = (title: string, message: string) => setModal({ visible: true, title, message });
    const hideModal = () => setModal({ visible: false, title: '', message: '' });

    const isLoginDisabled = !phone || !password || loading;

    const handleLogin = async () => {
        if (!phone || !password) {
            showModal('Required', 'Enter phone number and password.');
            return;
        }

        setLoading(true);

        try {
            const data = await driverLogin(phone, password);
            
            if (data.token) {
                // Save token and wait for it to complete
                try {
                    await AsyncStorage.setItem('auth-token', data.token);
                    console.log('Token saved successfully');
                } catch (storageError) {
                    console.error('ASYNC STORAGE ERROR:', storageError);
                    showModal('Error', 'Failed to save authentication token.');
                    setLoading(false);
                    return;
                }

                // Navigate only after token is saved
                resetLogoutFlag();
                navigation.replace('DriverTabs');
            } else {
                console.log('Login error response:', data);
                let errorMessage = data.message || data.error || 'Invalid credentials';
                
                // Provide more specific error messages
                if (errorMessage.toLowerCase().includes('invalid credentials') || errorMessage.toLowerCase().includes('incorrect password')) {
                  errorMessage = 'Invalid phone number or password. Please try again.';
                } else if (errorMessage.toLowerCase().includes('account not found') || errorMessage.toLowerCase().includes('user not found')) {
                  errorMessage = 'Account not found. Please check your phone number.';
                } else if (errorMessage.toLowerCase().includes('inactive') || errorMessage.toLowerCase().includes('deactivated')) {
                  errorMessage = 'Your account is deactivated. Please contact support.';
                }
                
                // Hide internal database/server errors from the user
                if (errorMessage.toLowerCase().includes('prisma') || data.status >= 500) {
                    errorMessage = 'An unexpected server error occurred. Please try again later.';
                }

                showModal('Access Denied', errorMessage);
            }
        } catch (error: any) {
            console.error("LOGIN ERROR:", error);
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
                    <Text style={styles.title}>Driver Login</Text>
                    <Text style={styles.subtitle}>
                        Enter your credentials to continue.
                    </Text>

                    <Text style={styles.label}>PHONE NUMBER</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="9876543210"
                        placeholderTextColor="#999"
                        keyboardType="phone-pad"
                        value={phone}
                        onChangeText={setPhone}
                    />

                    {/* Password label + Forgot Password */}
                    <View style={styles.passwordLabelRow}>
                        <Text style={styles.passwordLabel}>PASSWORD</Text>

                        <TouchableOpacity
                            onPress={() => navigation.navigate('ForgotPassword')}
                            activeOpacity={0.7}
                        >
                            <Text style={styles.forgotPassword}>
                                Forgot password?
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {/* Password Input */}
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
                            <TouchableOpacity
                                onPress={() => setShowPassword(p => !p)}
                                style={styles.eyeButton}
                            >
                                <Feather
                                    name={showPassword ? 'eye' : 'eye-off'}
                                    size={20}
                                    color="#C0C0C0"
                                />
                            </TouchableOpacity>
                        )}
                    </View>

                    <TouchableOpacity
                        style={[styles.button, isLoginDisabled && styles.disabledButton]}
                        onPress={handleLogin}
                        disabled={isLoginDisabled}
                    >
                        {loading ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <Text style={styles.buttonText}>Login</Text>
                        )}
                    </TouchableOpacity>

                    <View style={{ alignItems: 'center', marginTop: 15 }}>
                        <Text style={{ color: '#666' }}>
                            Join as driver partner?
                        </Text>

                        <Text
                            style={styles.link}
                            onPress={() => navigation.navigate('Register')}
                        >
                            Register here
                        </Text>
                    </View>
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

export default LoginScreen;

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
    },
    card: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 20,
    },
    title: {
        fontSize: 22,
        fontWeight: 'bold',
        marginBottom: 10,
    },
    subtitle: {
        color: '#666',
        marginBottom: 10,
    },
    label: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#888',
        marginTop: 10,
    },
    passwordLabelRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 10,
    },
    passwordLabel: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#888',
    },
    forgotPassword: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#000',
    },
    input: {
        backgroundColor: '#f1f1f1',
        borderRadius: 10,
        padding: 15,
        marginTop: 6,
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
        marginBottom: 10,
    },
    disabledButton: {
        backgroundColor: '#ccc',
    },
    buttonText: {
        color: '#fff',
        fontWeight: 'bold',
    },
    footer: {
        textAlign: 'center',
        marginTop: 15,
        color: '#666',
    },
    link: {
        fontWeight: 'bold',
        color: '#000',
    },
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)', // 🔥 keep this
        justifyContent: 'center',
        padding: 20,
    },
    background: {
        flex: 1,
    },
    logo: {
        color: '#fff',
        fontSize: 28,
        fontWeight: 'bold',
        textAlign: 'center',
        marginBottom: 20,
    },
});