// src/components/AppHeader.tsx
import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Image, TextInput } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getProfile, handleLogoutIfRequired } from '../api/driverApi';
import CustomAlert from './CustomAlert';
import { SUPPORTED_LANGUAGES, useLanguage } from '../context/LanguageContext';

const AppHeader = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState<string | null>(null);
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showMenu, setShowMenu] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [languageSearch, setLanguageSearch] = useState('');
  const { currentLanguage, setLanguage, t } = useLanguage();
  const [alertInfo, setAlertInfo] = useState({ visible: false, title: '', message: '', type: 'info' as const, buttons: [] as any[] });
  const filteredLanguages = SUPPORTED_LANGUAGES.filter((language) =>
    language.nativeName.toLowerCase().includes(languageSearch.toLowerCase()) ||
    language.englishName.toLowerCase().includes(languageSearch.toLowerCase()) ||
    language.code.toLowerCase().includes(languageSearch.toLowerCase())
  );

  const showAlert = (title: string, message: string, buttons: any[] = [], type: 'info' | 'success' | 'error' | 'warning' = 'info') => setAlertInfo({ visible: true, title, message, buttons, type: type as 'info' });
  const hideAlert = () => setAlertInfo({ ...alertInfo, visible: false });

  useFocusEffect(
    useCallback(() => {
      loadLocalProfile();
      fetchProfile();
    }, [])
  );

  const handleLogout = () => {
    setShowMenu(false);
    showAlert(
      'Confirm Logout',
      'Are you sure you want to log out?',
      [
        { text: 'Cancel', style: 'cancel', onPress: hideAlert },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            hideAlert();
            await AsyncStorage.multiRemove(['auth-token', 'profile']);
            navigation.replace('Login');
          },
        },
      ],
      'warning'
    );
  };



  const loadLocalProfile = async () => {
    const stored = await AsyncStorage.getItem('profile');
    if (stored) {
      const user = JSON.parse(stored);
      setName(user?.name || '');
      setProfileImage(user?.image || null);
      setLoading(false);
    }
  };

  const fetchProfile = async () => {
    try {
      const data = await getProfile();
      if (await handleLogoutIfRequired(data, navigation)) return;

      const user = data?.user || data;
      const fullName = user?.name || '';
      const image = user?.photo || null;

      setName(fullName);
      setProfileImage(image);
      setLoading(false);

      await AsyncStorage.setItem(
        'profile',
        JSON.stringify({ name: fullName, image })
      );
    } catch {
      setLoading(false);
    }
  };

  const getInitial = (fullName?: string | null) => {
    if (!fullName) return '';
    return fullName.trim().charAt(0).toUpperCase();
  };

  return (
    <View style={styles.header}>
      <Image
        source={require('../../assets/carlogo.png')}
        style={styles.logo}
        resizeMode="contain"
      />

      <View style={styles.right}>
        {/* Language + Avatar */}
        <View style={styles.profileRow}>
          <TouchableOpacity
            style={styles.languageTrigger}
            onPress={() => setShowLanguageModal(true)}
          >
            <Feather name="globe" size={14} color="#d1d5db" />
            <Text style={styles.languageTriggerText} numberOfLines={1}>
              {currentLanguage.nativeName}
            </Text>
            <Feather name="chevron-down" size={12} color="#9ca3af" />
          </TouchableOpacity>

          {/* Profile Circle */}
          <View style={styles.avatar}>
            {loading ? (
              <Feather name="loader" size={16} color="#000" />
            ) : profileImage ? (
              <Image
                source={{ uri: profileImage }}
                style={styles.avatarImage}
              />
            ) : (
              <Text style={styles.avatarText}>
                {getInitial(name)}
              </Text>
            )}
          </View>
        </View>

        {/* Settings Icon */}
        <TouchableOpacity
          style={styles.icon}
          onPress={() => setShowMenu(true)}
        >
          <Feather name="settings" size={20} color="#fff" />
        </TouchableOpacity>

        {/* Dropdown Menu */}
        <Modal
          visible={showMenu}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setShowMenu(false)}
        >
          <TouchableOpacity 
            style={styles.modalOverlay} 
            activeOpacity={1} 
            onPressOut={() => setShowMenu(false)}
          >
            <View style={[styles.dropdown, { top: insets.top + 40 }]}>
              <TouchableOpacity
                style={[
                  styles.dropdownItem,
                  route.name === 'Profile' && styles.activeDropdownItem
                ]}
                onPress={() => {
                  setShowMenu(false);
                  navigation.navigate('Profile');
                }}
              >
                <Text 
                  style={[
                    styles.dropdownText, 
                    route.name === 'Profile' && { color: '#2563eb', fontWeight: 'bold' }
                  ]}
                >
                  {t('nav.profile', 'Profile')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.dropdownItem} onPress={handleLogout}>
                <Text style={[styles.dropdownText, { color: '#ef4444' }]}>{t('nav.logout', 'Logout')}</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>

        <Modal
          visible={showLanguageModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowLanguageModal(false)}
        >
          <View style={styles.languageModalOverlay}>
            <View style={styles.languageModal}>
              <View style={styles.languageModalHeader}>
                <View style={styles.languageHeaderIcon}>
                  <Feather name="globe" size={18} color="#fff" />
                </View>
                <View style={styles.languageModalTitleWrap}>
                  <Text style={styles.languageModalTitle}>
                    {t('lang.title', 'Select your preferred language')}
                  </Text>
                  <Text style={styles.languageModalSubtitle}>
                    {t('lang.subtitle', 'Choose the language you would like to use across DriveMate')}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.languageClose}
                  onPress={() => setShowLanguageModal(false)}
                >
                  <Feather name="x" size={16} color="#6b7280" />
                </TouchableOpacity>
              </View>

              <View style={styles.languageSearchWrap}>
                <Feather name="search" size={16} color="#9ca3af" />
                <TextInput
                  value={languageSearch}
                  onChangeText={setLanguageSearch}
                  placeholder={t('lang.search', 'Search language...')}
                  placeholderTextColor="#9ca3af"
                  style={styles.languageSearch}
                />
              </View>

              <View style={styles.languageList}>
                {filteredLanguages.map((language) => {
                  const isSelected = language.code === currentLanguage.code;
                  return (
                    <TouchableOpacity
                      key={language.code}
                      style={[
                        styles.languageOption,
                        isSelected && styles.languageOptionSelected,
                      ]}
                      onPress={async () => {
                        await setLanguage(language.code);
                        setShowLanguageModal(false);
                        setLanguageSearch('');
                      }}
                    >
                      <View>
                        <Text style={[
                          styles.languageNative,
                          isSelected && styles.languageNativeSelected,
                        ]}>
                          {language.nativeName}
                        </Text>
                        <Text style={[
                          styles.languageEnglish,
                          isSelected && styles.languageEnglishSelected,
                        ]}>
                          {language.englishName}
                        </Text>
                      </View>
                      <View style={[
                        styles.languageRadio,
                        isSelected && styles.languageRadioSelected,
                      ]}>
                        {isSelected && <Feather name="check" size={12} color="#111827" />}
                      </View>
                    </TouchableOpacity>
                  );
                })}
                {filteredLanguages.length === 0 && (
                  <Text style={styles.noLanguageText}>
                    No languages found matching "{languageSearch}"
                  </Text>
                )}
              </View>

              <View style={styles.languageFooter}>
                <Text style={styles.languageFooterText}>
                  {currentLanguage.nativeName} ({currentLanguage.englishName})
                </Text>
                <TouchableOpacity
                  style={styles.languageDone}
                  onPress={() => setShowLanguageModal(false)}
                >
                  <Text style={styles.languageDoneText}>{t('lang.done', 'Done')}</Text>
                </TouchableOpacity>
              </View>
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
    </View>
  );
};

export default AppHeader;

const styles = StyleSheet.create({
  header: {
    backgroundColor: '#000',
    padding: 15,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10, // Ensure the dropdown overlaps the tabs below
  },

  logo: {
    width: 115,
    height: 38,
    marginLeft: -4,
  },

  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  userName: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    maxWidth: 100, // prevents overflow
  },

  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ddd',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden', // 🔥 important
  },

  avatarText: {
    fontWeight: 'bold',
  },

  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 16,
  },

  icon: {
    padding: 6,
  },

  languageTrigger: {
    height: 34,
    maxWidth: 118,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#171717',
    borderWidth: 1,
    borderColor: '#404040',
    borderRadius: 17,
    paddingHorizontal: 9,
  },

  languageTriggerText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },

  modalOverlay: {
    flex: 1,
  },

  dropdown: {
    position: 'absolute',
    right: 15,
    backgroundColor: '#fff',
    borderRadius: 8,
    width: 150,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  dropdownItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f1f1',
  },
  activeDropdownItem: {
    backgroundColor: '#eff6ff',
  },
  dropdownText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },

  dropdownLanguageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },

  languageModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.60)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },

  languageModal: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '85%',
    backgroundColor: '#fff',
    borderRadius: 22,
    overflow: 'hidden',
  },

  languageModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    padding: 16,
  },

  languageHeaderIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#0B192C',
    alignItems: 'center',
    justifyContent: 'center',
  },

  languageModalTitleWrap: {
    flex: 1,
    marginHorizontal: 10,
  },

  languageModalTitle: {
    color: '#111827',
    fontSize: 15,
    fontWeight: '900',
  },

  languageModalSubtitle: {
    color: '#6b7280',
    fontSize: 11,
    marginTop: 3,
  },

  languageClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
  },

  languageSearchWrap: {
    marginHorizontal: 16,
    marginTop: 14,
    height: 44,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    backgroundColor: '#f9fafb',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },

  languageSearch: {
    flex: 1,
    color: '#111827',
    fontSize: 14,
    paddingHorizontal: 8,
  },

  languageList: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
  },

  languageOption: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 14,
    paddingHorizontal: 14,
    marginBottom: 8,
  },

  languageOptionSelected: {
    backgroundColor: '#171717',
    borderColor: '#171717',
  },

  languageNative: {
    color: '#111827',
    fontSize: 16,
    fontWeight: '800',
  },

  languageNativeSelected: {
    color: '#fff',
  },

  languageEnglish: {
    color: '#6b7280',
    fontSize: 12,
    marginTop: 2,
  },

  languageEnglishSelected: {
    color: '#d1d5db',
  },

  languageRadio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#d1d5db',
    alignItems: 'center',
    justifyContent: 'center',
  },

  languageRadioSelected: {
    backgroundColor: '#fff',
    borderColor: '#fff',
  },

  noLanguageText: {
    textAlign: 'center',
    color: '#9ca3af',
    fontSize: 13,
    paddingVertical: 24,
  },

  languageFooter: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    backgroundColor: '#f9fafb',
    paddingHorizontal: 16,
  },

  languageFooterText: {
    flex: 1,
    color: '#6b7280',
    fontSize: 11,
    fontWeight: '600',
  },

  languageDone: {
    backgroundColor: '#0B192C',
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },

  languageDoneText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },
});