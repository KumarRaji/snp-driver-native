import React, { useState } from 'react';

import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    ActivityIndicator,
    Image,
    Modal,
    KeyboardAvoidingView,
    Platform,
    ImageBackground,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useNavigation } from '@react-navigation/native';
import { API_BASE_URL } from '../api/config';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import CustomAlert from '../components/CustomAlert';

const RegisterScreen = () => {
    const navigation = useNavigation<any>();

    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [step, setStep] = useState(1);
    const [sameAddress, setSameAddress] = useState(false);

    const [form, setForm] = useState({
        name: '',
        email: '',
        phone: '',
        password: '',
        permanentAddress: '',
        currentAddress: '',
        aadharNo: '',
        licenseNo: '',
        licenseExpiryDate: '',
        alternateMobile1: '',
        alternateMobile2: '',
        alternateMobile3: '',
        alternateMobile4: '',
        gpayNo: '',
        otp: '',
        policeVerificationCertificateNo: '',
        policeVerificationExpiryDate: '',
    });

    const [otpVerified, setOtpVerified] = useState(false);
    const [images, setImages] = useState<any>({});
    const [uploadedUrls, setUploadedUrls] = useState<any>({});
    const [showLicensePicker, setShowLicensePicker] = useState(false);
    const [showPolicePicker, setShowPolicePicker] = useState(false);
    const [alertInfo, setAlertInfo] = useState({ visible: false, title: '', message: '', type: 'info' as const, buttons: [] as any[] });

    const showAlert = (title: string, message: string, buttons: any[] = [], type: 'info' | 'success' | 'error' | 'warning' = 'info') => setAlertInfo({ visible: true, title, message, buttons, type: type as 'info' });
    const showModal = (title: string, message: string, type: 'info' | 'success' | 'error' | 'warning' = 'error') => showAlert(title, message, [], type);
    const hideAlert = () => setAlertInfo({ ...alertInfo, visible: false });

    const formatDate = (date: Date) => {
        const dd = String(date.getDate()).padStart(2, '0');
        const mm = String(date.getMonth() + 1).padStart(2, '0');
        const yyyy = date.getFullYear();
        return `${dd}-${mm}-${yyyy}`;
    };

    const getToday = () => {
        const today = new Date();
        return new Date(today.getFullYear(), today.getMonth(), today.getDate());
    };

    const parseDate = (value: string) => {
        const [dd, mm, yyyy] = value.split('-').map(Number);
        return new Date(yyyy, mm - 1, dd);
    };

    const isPastDate = (value: string | Date) => {
        const date = typeof value === 'string' ? parseDate(value) : value;
        const normalizedDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        return normalizedDate.getTime() < getToday().getTime();
    };

    const scrollRef = React.useRef<ScrollView>(null);

    const nextStep = () => {
        setStep((current) => current + 1);
        scrollRef.current?.scrollTo({ y: 0, animated: false });
    };
    const prevStep = () => setStep((current) => current - 1);

    const updateFormField = (field: string, value: string) => {
        setForm((prev) => {
            const nextState = { ...prev, [field]: value };

            if (field === 'permanentAddress' && sameAddress) {
                nextState.currentAddress = value;
            }

            return nextState;
        });
    };

    const [sourceModal, setSourceModal] = useState<string | null>(null);

    const pickImage = (field: string) => setSourceModal(field);

    const handleImageSource = async (field: string, source: 'camera' | 'gallery') => {
        setSourceModal(null);
        if (source === 'camera') {
            const { status } = await ImagePicker.requestCameraPermissionsAsync();
            if (status !== 'granted') {
                showModal('Permission Required', 'Camera permission is needed to take photos.');
                return;
            }
            const result = await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7 });
            if (!result.canceled) setImages((prev: any) => ({ ...prev, [field]: result.assets[0] }));
        } else {
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (status !== 'granted') {
                showModal('Permission Required', 'Gallery permission is needed to select photos.');
                return;
            }
            const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7 });
            if (!result.canceled) setImages((prev: any) => ({ ...prev, [field]: result.assets[0] }));
        }
    };

    const uploadFile = async (image: any) => {
        if (!image) return '';

        const formData = new FormData();
        formData.append('file', {
            uri: image.uri,
            name: 'file.jpg',
            type: 'image/jpeg',
        } as any);

        const res = await fetch('https://api.makecallsnp.com/api/upload/file', {
            method: 'POST',
            body: formData,
        });

        const text = await res.text();
        let data: any = null;

        try {
            data = JSON.parse(text);
        } catch {
            throw new Error('Upload failed. Please try again.');
        }

        if (!res.ok) throw new Error(data?.message || 'Upload failed. Please try again.');

        return data.fileId || data.url || data.file?.url || '';
    };

    const sendOTP = async (): Promise<boolean> => {
        const cleanPhone = form.phone.replace(/[^0-9]/g, '');
        if (cleanPhone.length !== 10) {
            showModal('Error', 'Phone number must be 10 digits');
            return false;
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000);

        try {
            const response = await fetch(`${API_BASE_URL}/api/auth/send-otp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', accept: 'application/json' },
                body: JSON.stringify({ phone: cleanPhone }),
                signal: controller.signal,
            });

            const text = await response.text();
            let data: any = null;
            try {
                data = JSON.parse(text);
            } catch {
                showModal('Error', 'Server returned an invalid response');
                return false;
            }

            if (response.ok && (data.success === undefined || data.success === true)) {
                return true;
            } else {
                showModal('Error', data.message || `Failed to send OTP (${response.status})`);
                return false;
            }
        } catch {
            showModal('Error', 'Unable to send OTP. Please check your connection and try again.');
            return false;
        } finally {
            clearTimeout(timeoutId);
        }
    };

    const handleCompleteRegistration = async () => {
        if (!form.name || !form.phone || !form.password || !form.permanentAddress) {
            showModal('Error', 'Please fill your personal details first');
            return;
        }
        if (!form.policeVerificationExpiryDate) {
            showModal('Error', 'Please select the police verification expiry date');
            return;
        }
        if (isPastDate(form.policeVerificationExpiryDate)) {
            showModal('Invalid Date', 'Police verification expiry date cannot be a past date');
            return;
        }

        setLoading(true);

        try {
            const otpSent = await sendOTP();
            if (!otpSent) return;

            const uploadedDocumentUrls = {
                photo: await uploadFile(images.photo),
                dlPhoto: await uploadFile(images.dlPhoto),
                panPhoto: await uploadFile(images.panPhoto),
                aadharPhoto: await uploadFile(images.aadharPhoto),
                policeVerificationPhoto: await uploadFile(images.policeVerificationPhoto),
            };

            setUploadedUrls(uploadedDocumentUrls);
            setStep(4);
        } catch {
            showModal('Error', 'Document upload failed');
        } finally {
            setLoading(false);
        }
    };

    const verifyOTP = async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/auth/verify-otp-only`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone: form.phone, otp: form.otp }),
            });

            const text = await response.text();

            const data = JSON.parse(text);

            if (response.ok) {
                setOtpVerified(true);
                await driverRegister(uploadedUrls);
            } else {
                showModal('Error', data.message || `Invalid OTP (${response.status})`);
            }
        } catch {
            showModal('Error', 'OTP Verification Failed');
        }
    };

    const driverRegister = async (urls: any) => {
        if (!form.name || !form.phone || !form.password || !form.aadharNo || !form.licenseNo || !form.licenseExpiryDate) {
            showModal('Error', 'Please complete the identification details');
            return;
        }
        if (isPastDate(form.licenseExpiryDate)) {
            showModal('Invalid Date', 'License expiry date cannot be a past date');
            return;
        }
        if (!form.policeVerificationExpiryDate) {
            showModal('Error', 'Please select the police verification expiry date');
            return;
        }
        if (isPastDate(form.policeVerificationExpiryDate)) {
            showModal('Invalid Date', 'Police verification expiry date cannot be a past date');
            return;
        }

        setLoading(true);

        try {
            const registerPayload = {
                name: form.name,
                email: form.email,
                phone: form.phone,
                password: form.password,
                currentAddress: form.currentAddress,
                permanentAddress: form.permanentAddress,
                aadharNo: form.aadharNo,
                licenseNo: form.licenseNo,
                licenseExpiryDate: form.licenseExpiryDate,
                altPhone: [form.alternateMobile1, form.alternateMobile2, form.alternateMobile3, form.alternateMobile4].filter(Boolean),
                upiId: form.gpayNo,
                photo: urls.photo || '',
                dlPhoto: urls.dlPhoto || '',
                panPhoto: urls.panPhoto || '',
                aadharPhoto: urls.aadharPhoto || '',
                policeVerificationPhoto: urls.policeVerificationPhoto || '',
                policeVerificationCertificateNo: form.policeVerificationCertificateNo.trim(),
                policeVerificationExpiryDate: form.policeVerificationExpiryDate,
            };

            const response = await fetch(`${API_BASE_URL}/api/driver/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', accept: 'application/json' },
                body: JSON.stringify(registerPayload),
            });

            const text = await response.text();
            let data: any = null;

            try {
                data = JSON.parse(text);
            } catch {
                throw new Error('Server not responding. Please try again later.');
            }

            if (response.ok) {
                if (data.token) {
                    await AsyncStorage.setItem('auth-token', data.token);
                }
                showModal('Success', 'Registration successful', 'success');
                setTimeout(() => navigation.replace('Login'), 1500);
            } else {
                showModal('Error', data.message || data.error || 'Registration failed');
            }
        } catch {
            showModal('Error', 'Network error');
        } finally {
            setLoading(false);
        }
    };

    const renderTextField = (
        field: string,
        label: string,
        placeholder = '',
        options: any = {}
    ) => {
        const isPassword = options.secureTextEntry && field === 'password';
        return (
            <View key={field}>
                <Text style={styles.label}>{label}</Text>
                <View style={isPassword ? styles.passwordWrapper : undefined}>
                    <TextInput
                        style={[
                            options.multiline
                                ? styles.textareaInput
                                : isPassword ? styles.passwordInput : styles.input,
                        ]}
                        placeholder={placeholder}
                        placeholderTextColor="#999"
                        value={(form as any)[field]}
                        secureTextEntry={isPassword ? !showPassword : (options.secureTextEntry || false)}
                        keyboardType={options.keyboardType || 'default'}
                        autoCapitalize={options.autoCapitalize || 'none'}
                        multiline={options.multiline || false}
                        numberOfLines={options.numberOfLines || 1}
                        maxLength={options.maxLength}
                        editable={options.editable !== undefined ? options.editable : true}
                        onChangeText={(text) => {
                            let value = text;
                            if (options.numericOnly) {
                                value = text.replace(/[^0-9]/g, '');
                            }
                            updateFormField(field, value);
                        }}
                    />
                    {isPassword && form.password.length > 0 && (
                        <TouchableOpacity onPress={() => setShowPassword(p => !p)} style={styles.eyeButton}>
                            <Feather name={showPassword ? 'eye' : 'eye-off'} size={20} color="#C0C0C0" />
                        </TouchableOpacity>
                    )}
                </View>
            </View>
        );
    };

    const renderPersonalDetails = () => (
        <View>
            <Text style={styles.stepSubTitle}>Enter your basic profile information to get started.</Text>
            {renderTextField('name', 'Full Name *', 'Enter your full name', { autoCapitalize: 'words' })}
            {renderTextField('phone', 'Phone Number * (10 digits)', 'Enter phone number', { keyboardType: 'phone-pad', numericOnly: true, maxLength: 10 })}
            {renderTextField('password', 'Password *', 'Enter password', { secureTextEntry: true })}
            {renderTextField('permanentAddress', 'Permanent Address *', 'Enter permanent address', { multiline: true, numberOfLines: 3 })}

            <TouchableOpacity
                style={styles.checkboxRow}
                onPress={() => {
                    const nextValue = !sameAddress;
                    setSameAddress(nextValue);
                    if (nextValue) {
                        updateFormField('currentAddress', form.permanentAddress);
                    } else {
                        updateFormField('currentAddress', '');
                    }
                }}
            >
                <View style={[styles.checkboxBox, sameAddress && styles.checkboxBoxChecked]}>
                    {sameAddress ? <Text style={styles.checkboxCheck}>✓</Text> : null}
                </View>
                <Text style={styles.checkboxLabel}>Same as Permanent Address</Text>
            </TouchableOpacity>

            {!sameAddress ? renderTextField('currentAddress', 'Current Address *', 'Enter current address', {
                multiline: true,
                numberOfLines: 3,
            }) : null}
        </View>
    );

    const renderIdentification = () => (
        <View>
            <Text style={styles.stepSubTitle}>Provide your driving credentials and alternate contacts.</Text>
            {renderTextField('aadharNo', 'Aadhar Number * (12 digits)', 'Enter aadhaar number', { keyboardType: 'phone-pad', numericOnly: true, maxLength: 12 })}
            {renderTextField('licenseNo', 'Driving License Number *', 'Enter driving license number', { autoCapitalize: 'characters' })}
            <Text style={styles.label}>License Expiry Date *</Text>
            <TouchableOpacity style={styles.dateInput} onPress={() => setShowLicensePicker(true)}>
                <Text style={form.licenseExpiryDate ? styles.dateText : styles.datePlaceholder}>
                    {form.licenseExpiryDate || 'DD-MM-YYYY'}
                </Text>
                <Feather name="calendar" size={18} color="#888" />
            </TouchableOpacity>
            {showLicensePicker && (
                <DateTimePicker
                    value={
                        form.licenseExpiryDate && !isPastDate(form.licenseExpiryDate)
                            ? parseDate(form.licenseExpiryDate)
                            : getToday()
                    }
                    mode="date"
                    display="default"
                    minimumDate={getToday()}
                    onChange={(_, date) => {
                        setShowLicensePicker(false);
                        if (date && !isPastDate(date)) {
                            updateFormField('licenseExpiryDate', formatDate(date));
                        } else if (date) {
                            showModal('Invalid Date', 'License expiry date cannot be a past date');
                        }
                    }}
                />
            )}
            {renderTextField('gpayNo', 'GPay / PhonePe Number', 'Enter UPI number', { keyboardType: 'phone-pad', numericOnly: true, maxLength: 10 })}
            {renderTextField('alternateMobile1', 'Alternate Phone 1 (Optional)', 'Enter alternate phone', { keyboardType: 'phone-pad', numericOnly: true, maxLength: 10 })}
            {renderTextField('alternateMobile2', 'Alternate Phone 2 (Optional)', 'Enter alternate phone', { keyboardType: 'phone-pad', numericOnly: true, maxLength: 10 })}
            {renderTextField('alternateMobile3', 'Alternate Phone 3 (Optional)', 'Enter alternate phone', { keyboardType: 'phone-pad', numericOnly: true, maxLength: 10 })}
            {renderTextField('alternateMobile4', 'Alternate Phone 4 (Optional)', 'Enter alternate phone', { keyboardType: 'phone-pad', numericOnly: true, maxLength: 10 })}
        </View>
    );

    const renderDocuments = () => (
        <View>
            <Text style={styles.stepSubTitle}>Upload clear photos of your required documents to complete.</Text>
            <View style={styles.uploadGrid}>
                {[
                    { key: 'photo', label: 'Profile Photo', icon: 'image' },
                    { key: 'dlPhoto', label: 'Driving License', icon: 'file-text' },
                    { key: 'panPhoto', label: 'PAN Card', icon: 'credit-card' },
                    { key: 'aadharPhoto', label: 'Aadhar Card', icon: 'file' },
                    { key: 'policeVerificationPhoto', label: 'Police Verification', icon: 'shield' },
                ].map((item) => (
                    <TouchableOpacity
                        key={item.key}
                        style={styles.uploadBox}
                        onPress={() => pickImage(item.key)}
                    >
                        {images[item.key] ? (
                            <Image source={{ uri: images[item.key].uri }} style={styles.image} />
                        ) : (
                            <View style={styles.uploadContent}>
                                <Feather name={item.icon as any} size={22} color="#6b7280" style={styles.icon} />
                                <Text style={styles.uploadText}>{item.label}</Text>
                            </View>
                        )}
                    </TouchableOpacity>
                ))}
            </View>
            <Text style={styles.label}>Police Verification Expiry Date *</Text>
            <Text style={styles.fieldHint}>Typically valid for 1 year from issue date.</Text>
            <TouchableOpacity style={styles.dateInput} onPress={() => setShowPolicePicker(true)}>
                <Text style={form.policeVerificationExpiryDate ? styles.dateText : styles.datePlaceholder}>
                    {form.policeVerificationExpiryDate || 'DD-MM-YYYY'}
                </Text>
                <Feather name="calendar" size={18} color="#888" />
            </TouchableOpacity>
            {showPolicePicker && (
                <DateTimePicker
                    value={
                        form.policeVerificationExpiryDate && !isPastDate(form.policeVerificationExpiryDate)
                            ? parseDate(form.policeVerificationExpiryDate)
                            : getToday()
                    }
                    mode="date"
                    display="default"
                    minimumDate={getToday()}
                    onChange={(_, date) => {
                        setShowPolicePicker(false);
                        if (date && !isPastDate(date)) {
                            updateFormField('policeVerificationExpiryDate', formatDate(date));
                        } else if (date) {
                            showModal('Invalid Date', 'Police verification expiry date cannot be a past date');
                        }
                    }}
                />
            )}
            {renderTextField(
                'policeVerificationCertificateNo',
                'Police Verification Certificate No',
                'e.g. POL-VER-2026-XXXX',
                { autoCapitalize: 'characters' }
            )}
        </View>
    );

    const renderOTP = () => (
        <View>
            <View style={styles.infoBox}>
                <Text style={styles.infoText}>
                    We've sent a 6-digit verification code to your registered mobile numbers.
                </Text>
            </View>
            <Text style={styles.label}>OTP FOR {form.phone} *</Text>
            <TextInput
                style={styles.input}
                placeholder="Enter 6-digit code"
                placeholderTextColor="#999"
                keyboardType="number-pad"
                maxLength={6}
                value={form.otp}
                onChangeText={(text) => updateFormField('otp', text.replace(/[^0-9]/g, ''))}
            />
            {form.alternateMobile1 !== '' && (
                <View>
                    <Text style={styles.label}>OTP FOR {form.alternateMobile1} (ALTERNATE) *</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Enter 6-digit code"
                        placeholderTextColor="#999"
                        keyboardType="number-pad"
                        maxLength={6}
                    />
                </View>
            )}
        </View>
    );

    const renderStepContent = () => {
        if (step === 1) return renderPersonalDetails();
        if (step === 2) return renderIdentification();
        if (step === 3) return renderDocuments();
        return renderOTP();
    };

    const isStepValid = () => {
        if (step === 1) return !!(form.name && form.phone.length === 10 && form.password && form.permanentAddress && (sameAddress || form.currentAddress));
        if (step === 2) return !!(form.aadharNo.length === 12 && form.licenseNo && form.licenseExpiryDate && !isPastDate(form.licenseExpiryDate));
        if (step === 3) return !!(form.policeVerificationExpiryDate && !isPastDate(form.policeVerificationExpiryDate));
        if (step === 4) return form.otp.length === 6;
        return false;
    };

    const buttonText = step === 1
        ? 'Continue →'
        : step === 2
            ? 'Continue →'
            : step === 3
                ? 'Complete Registration'
                : 'Verify & Login';

    const handlePrimaryAction = () => {
        if (step === 1) {
            if (!form.name || !form.phone || !form.password || !form.permanentAddress) {
                showModal('Error', 'Please fill the required personal details');
                return;
            }

            nextStep();
            return;
        }

        if (step === 2) {
            if (!form.aadharNo || !form.licenseNo || !form.licenseExpiryDate) {
                showModal('Error', 'Please fill the required identification fields');
                return;
            }
            if (isPastDate(form.licenseExpiryDate)) {
                showModal('Invalid Date', 'License expiry date cannot be a past date');
                return;
            }

            nextStep();
            return;
        }

        if (step === 3) {
            handleCompleteRegistration();
            return;
        }

        verifyOTP();
    };

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <ImageBackground
                source={{ uri: 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7' }}
                style={styles.container}
                blurRadius={3}
            >
                <View style={styles.overlay}>
                    <Text style={styles.logo}>SNP</Text>

                    <View style={styles.card}>
                        <ScrollView
                            ref={scrollRef}
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={styles.scrollContent}
                            keyboardShouldPersistTaps="handled"
                            keyboardDismissMode="on-drag"
                        >
                            <View style={styles.headerRow}>
                                <TouchableOpacity onPress={() => step === 1 ? navigation.goBack() : prevStep()}>
                                    <Text style={styles.back}>{step === 1 ? '← Back to Login' : '← Back'}</Text>
                                </TouchableOpacity>
                                <View style={styles.stepBadge}>
                                    <Text style={styles.stepText}>Step {step} of 4</Text>
                                </View>
                            </View>

                            {step === 4 ? (
                                <Text style={styles.title}>OTP Verification</Text>
                            ) : step === 1 ? (
                                <Text style={styles.title}>Personal Details</Text>
                            ) : step === 2 ? (
                                <Text style={styles.title}>Identification & Contact</Text>
                            ) : (
                                <Text style={styles.title}>Document Uploads</Text>
                            )}
                            {step === 4 && (
                                <Text style={styles.subTitle}>
                                    Please verify your phone numbers to activate your account.
                                </Text>
                            )}
                            {renderStepContent()}
                        </ScrollView>

                        <View style={styles.buttonRow}>
                            {step === 4 ? (
                                <TouchableOpacity
                                    style={[styles.verifyButton, !isStepValid() && styles.buttonDisabled]}
                                    onPress={handlePrimaryAction}
                                    disabled={loading || !isStepValid()}
                                >
                                    {loading ? (
                                        <ActivityIndicator color="#fff" />
                                    ) : (
                                        <Text style={styles.verifyText}>Verify &amp; Login ✓</Text>
                                    )}
                                </TouchableOpacity>
                            ) : (
                                <TouchableOpacity
                                    style={[styles.primaryButton, !isStepValid() && styles.buttonDisabled]}
                                    onPress={handlePrimaryAction}
                                    disabled={loading || !isStepValid()}
                                >
                                    {loading ? (
                                        <ActivityIndicator color="#fff" />
                                    ) : (
                                        <Text style={styles.btnText}>{buttonText}</Text>
                                    )}
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                </View>
            </ImageBackground>

            <Modal visible={!!sourceModal} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <View style={styles.sourceModal}>
                        <Text style={styles.sourceTitle}>Upload Photo</Text>
                        <Text style={styles.sourceSubTitle}>Choose how to add your document photo</Text>
                        <TouchableOpacity style={styles.sourceOption} onPress={() => handleImageSource(sourceModal!, 'camera')}>
                            <Feather name="camera" size={22} color="#111" />
                            <View style={styles.sourceOptionText}>
                                <Text style={styles.sourceOptionLabel}>Take Photo</Text>
                                <Text style={styles.sourceOptionHint}>Open camera to capture now</Text>
                            </View>
                            <Feather name="chevron-right" size={18} color="#aaa" />
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.sourceOption} onPress={() => handleImageSource(sourceModal!, 'gallery')}>
                            <Feather name="image" size={22} color="#111" />
                            <View style={styles.sourceOptionText}>
                                <Text style={styles.sourceOptionLabel}>Choose from Gallery</Text>
                                <Text style={styles.sourceOptionHint}>Pick an existing photo</Text>
                            </View>
                            <Feather name="chevron-right" size={18} color="#aaa" />
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.sourceCancelBtn} onPress={() => setSourceModal(null)}>
                            <Text style={styles.sourceCancelText}>Cancel</Text>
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
                onClose={hideAlert}
            />
        </KeyboardAvoidingView>
    );
};

export default RegisterScreen;

const styles = StyleSheet.create({
    container: {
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
        borderRadius: 22,
        padding: 20,
        paddingBottom: 15,
        maxHeight: '88%',
        elevation: 5,
        width: '98%',
        alignSelf: 'center',
    },
    scrollContent: {
        paddingBottom: 20,
    },
    back: {
        color: '#888',
        marginBottom: 10,
        fontWeight: 'bold',
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    title: {
        fontSize: 17,
        fontWeight: '700',
        flex: 1,
    },
    subTitle: {
        fontSize: 13,
        color: '#6b7280',
        marginBottom: 4,
    },
    progressBadge: {
        backgroundColor: '#111827',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
    },
    progressBadgeText: {
        color: '#fff',
        fontSize: 12,
        fontWeight: 'bold',
    },
    stepBadge: {
        backgroundColor: '#F5F5F5',
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 20,
    },
    stepText: {
        fontSize: 12,
        color: '#777',
        fontWeight: '700',
    },
    fieldHint: {
        fontSize: 11,
        color: '#9ca3af',
        marginTop: 5,
    },
    stepSubTitle: {
        fontSize: 12,
        color: '#6b7280',
        marginBottom: 6,
        marginTop: 2,
    },
    dateInput: {
        backgroundColor: '#F8F8F8',
        borderRadius: 14,
        height: 52,
        paddingHorizontal: 15,
        marginTop: 6,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    dateText: {
        fontSize: 14,
        color: '#222',
    },
    datePlaceholder: {
        fontSize: 14,
        color: '#999',
    },
    infoBox: {
        backgroundColor: '#EEF5FF',
        borderRadius: 14,
        padding: 14,
        marginTop: 15,
        marginBottom: 18,
    },
    infoText: {
        color: '#3B82F6',
        fontSize: 13,
        fontWeight: '500',
    },
    verifyButton: {
        flex: 1,
        backgroundColor: '#000',
        padding: 16,
        borderRadius: 14,
        alignItems: 'center',
    },
    verifyText: {
        color: '#fff',
        fontWeight: 'bold',
        fontSize: 15,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        marginTop: 6,
        marginBottom: 8,
        color: '#111827',
    },
    label: {
        fontSize: 11,
        color: '#888',
        marginTop: 8,
        marginBottom: 2,
        fontWeight: 'bold',
        textTransform: 'uppercase',
    },
    input: {
        backgroundColor: '#F8F8F8',
        borderRadius: 14,
        height: 52,
        paddingHorizontal: 15,
        marginTop: 6,
    },
    passwordWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F8F8F8',
        borderRadius: 14,
        marginTop: 6,
    },
    passwordInput: {
        flex: 1,
        height: 52,
        paddingHorizontal: 15,
    },
    eyeButton: {
        paddingHorizontal: 14,
    },
    textareaInput: {
        backgroundColor: '#F8F8F8',
        borderRadius: 14,
        minHeight: 110,
        paddingHorizontal: 15,
        paddingTop: 14,
        paddingBottom: 14,
        marginTop: 6,
        textAlignVertical: 'top',
    },
    textarea: {
        minHeight: 100,
        textAlignVertical: 'top',
    },
    checkboxRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 12,
        marginBottom: 18,
    },
    checkboxBox: {
        width: 24,
        height: 24,
        borderWidth: 1.5,
        borderColor: '#9CA3AF',
        borderRadius: 6,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    checkboxBoxChecked: {
        backgroundColor: '#111827',
        borderColor: '#111827',
    },
    checkboxCheck: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '700',
    },
    checkboxLabel: {
        flex: 1,
        fontSize: 14,
        color: '#374151',
        fontWeight: '500',
    },
    helperText: {
        color: '#6b7280',
        marginTop: 8,
        fontSize: 13,
    },
    buttonRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 10,
        gap: 10,
    },
    primaryButton: {
        flex: 1,
        backgroundColor: '#000',
        padding: 16,
        borderRadius: 14,
        alignItems: 'center',
    },
    buttonDisabled: {
        backgroundColor: '#d1d5db',
    },
    secondaryButton: {
        backgroundColor: '#e5e7eb',
        paddingHorizontal: 16,
        paddingVertical: 16,
        borderRadius: 14,
        alignItems: 'center',
        minWidth: 100,
    },
    btnText: {
        color: '#fff',
        fontWeight: 'bold',
    },
    secondaryButtonText: {
        color: '#111827',
        fontWeight: 'bold',
    },
    uploadGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        marginTop: 10,
        rowGap: 12,
    },
    uploadBox: {
        width: '48%',
        height: 95,
        borderWidth: 1.5,
        borderStyle: 'dashed',
        borderColor: '#d1d5db',
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#fafafa',
    },
    uploadContent: {
        alignItems: 'center',
    },
    icon: {
        marginBottom: 5,
    },
    uploadText: {
        fontSize: 12,
        color: '#666',
        fontWeight: '500',
    },
    image: {
        width: '100%',
        height: '100%',
        borderRadius: 10,
    },
    sourceModal: {
        width: '90%',
        backgroundColor: '#fff',
        borderRadius: 20,
        padding: 20,
    },
    sourceTitle: {
        fontSize: 17,
        fontWeight: '700',
        color: '#111',
        marginBottom: 4,
    },
    sourceSubTitle: {
        fontSize: 12,
        color: '#888',
        marginBottom: 18,
    },
    sourceOption: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        borderTopWidth: 1,
        borderTopColor: '#f0f0f0',
        gap: 14,
    },
    sourceOptionText: {
        flex: 1,
    },
    sourceOptionLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: '#111',
    },
    sourceOptionHint: {
        fontSize: 11,
        color: '#999',
        marginTop: 2,
    },
    sourceCancelBtn: {
        marginTop: 14,
        paddingVertical: 13,
        borderRadius: 12,
        backgroundColor: '#f3f4f6',
        alignItems: 'center',
    },
    sourceCancelText: {
        fontWeight: '700',
        color: '#555',
        fontSize: 14,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.65)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContainer: {
        width: '88%',
        backgroundColor: '#fff',
        borderRadius: 18,
        overflow: 'hidden',
        elevation: 12,
    },
    modalHeader: {
        backgroundColor: '#EF4444',
        paddingVertical: 28,
        alignItems: 'center',
    },
    modalBody: {
        padding: 22,
        alignItems: 'center',
    },
    modalTitle: {
        fontSize: 22,
        fontWeight: '700',
        color: '#111',
        marginBottom: 10,
    },
    modalMessage: {
        fontSize: 15,
        color: '#666',
        textAlign: 'center',
        lineHeight: 24,
        marginBottom: 24,
    },
    modalButton: {
        backgroundColor: '#000',
        width: '100%',
        borderRadius: 12,
        paddingVertical: 14,
        alignItems: 'center',
    },
    modalButtonText: {
        color: '#fff',
        fontWeight: '700',
        fontSize: 16,
    },
}); 