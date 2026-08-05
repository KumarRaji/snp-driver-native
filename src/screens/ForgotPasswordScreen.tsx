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
import { useNavigation } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { sendOTP } from '../api/auth';
import CustomAlert from '../components/CustomAlert';

const ForgotPasswordScreen = () => {
    const navigation = useNavigation<any>();

    const [phone, setPhone] = useState('');
    const [loading, setLoading] = useState(false);
    const [modal, setModal] = useState({ visible: false, title: '', message: '' });

    const showModal = (title: string, message: string) => setModal({ visible: true, title, message });
    const hideModal = () => setModal({ visible: false, title: '', message: '' });

    const handleSendOTP = async () => {
        if (!phone) {
            showModal('Required', 'Please enter your mobile number.');
            return;
        }

        if (phone.length !== 10) {
            showModal('Invalid', 'Please enter a valid 10-digit mobile number.');
            return;
        }

        setLoading(true);

        try {
            // Call the sendOTP API
            const data = await sendOTP(phone);
            
            console.log('sendOTP API Result:', data);

            console.log('API response:', data);
            
            if (data.ok || data.success) {
                // API call was successful
                showModal('Success', 'OTP sent successfully to your mobile number.');
                setTimeout(() => navigation.navigate('VerifyOTP', { phone }), 1500);
            } else if (data.error) {
                // API call failed
                console.log('Processing error response:', data);
                let errorMessage = data.message || 'Failed to send OTP';
                console.log('Initial errorMessage:', errorMessage);
                
                // Provide more specific error messages
                if (data.isHtml) {
                    console.log('Response is HTML');
                    if (errorMessage && errorMessage.includes('404')) {
                        console.log('Error contains 404');
                        errorMessage = 'Forgot password endpoint not found. Please check if this feature is enabled.';
                    } else if (errorMessage && errorMessage.includes('500')) {
                        console.log('Error contains 500');
                        errorMessage = 'Server error. Please try again later.';
                    } else if (errorMessage && errorMessage.includes('CORS')) {
                        console.log('Error contains CORS');
                        errorMessage = 'Server configuration error. Please contact support.';
                    } else if (errorMessage && errorMessage.includes('HTML instead of JSON')) {
                        console.log('Error contains HTML instead of JSON');
                        errorMessage = 'Server returned unexpected response. The forgot password feature might not be implemented.';
                    }
                }
                
                // Hide internal database/server errors
                console.log('Checking for prisma or server errors');
                if ((errorMessage && errorMessage.toLowerCase().includes('prisma')) || data.status >= 500) {
                    console.log('Found prisma or server error');
                    errorMessage = 'An unexpected server error occurred. Please try again later.';
                }

                console.log('Final errorMessage:', errorMessage);
                showModal('Error', errorMessage);
            } else {
                // Unknown response format
                showModal('Error', 'Unexpected server response. Please try again.');
            }
        } catch (error: any) {
            console.error("SEND OTP ERROR:", error);
            
            // Safely get error message
            let errorMessage = 'An unexpected error occurred';
            if (error && typeof error === 'object') {
                if (error.message) {
                    errorMessage = error.message;
                } else if (error.toString) {
                    errorMessage = error.toString();
                }
            } else if (error) {
                errorMessage = String(error);
            }
            
            // Check for network errors
            const errorStr = String(errorMessage).toLowerCase();
            const isNetworkError = errorStr.includes('fetch') || errorStr.includes('network') || errorStr.includes('failed') || errorStr.includes('timeout');
            const errorTitle = isNetworkError ? 'Network Error' : 'Error';
            
            showModal(errorTitle, errorMessage);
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
                            <Text style={styles.backText}>Back to Login</Text>
                        </TouchableOpacity>

                        <Text style={styles.title}>Forgot Password?</Text>
                        <Text style={styles.subtitle}>
                            Enter your registered mobile number to receive an OTP.
                        </Text>

                        <Text style={styles.label}>MOBILE NUMBER</Text>
                        
                        <View style={styles.phoneInputContainer}>
                            <View style={styles.countryCodeContainer}>
                                <Text style={styles.countryCode}>+91</Text>
                                <Text style={styles.separator}>|</Text>
                            </View>
                            <TextInput
                                style={styles.phoneInput}
                                placeholder="9876543210"
                                placeholderTextColor="#999"
                                keyboardType="phone-pad"
                                value={phone}
                                onChangeText={setPhone}
                                maxLength={10}
                            />
                        </View>

                        <View style={styles.divider} />

                        <TouchableOpacity
                            style={[styles.button, (!phone || loading) && styles.disabledButton]}
                            onPress={handleSendOTP}
                            disabled={!phone || loading}
                        >
                            {loading ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <Text style={styles.buttonText}>Send OTP</Text>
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

export default ForgotPasswordScreen;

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
    phoneInputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f1f1f1',
        borderRadius: 10,
        marginTop: 6,
    },
    countryCodeContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 15,
        borderRightWidth: 1,
        borderRightColor: '#ddd',
    },
    countryCode: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#000',
    },
    separator: {
        fontSize: 16,
        color: '#999',
        marginLeft: 8,
        marginRight: 8,
    },
    phoneInput: {
        flex: 1,
        padding: 15,
        fontSize: 16,
    },
    divider: {
        height: 1,
        backgroundColor: '#eee',
        marginVertical: 20,
    },
    button: {
        backgroundColor: '#000',
        padding: 16,
        borderRadius: 14,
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