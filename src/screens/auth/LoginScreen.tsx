import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../components/Toast';
import { spacing, fontSize, radius, cardShadow } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import { getCredentials, getLastSiteUrl, saveLastSiteUrl } from '../../api/client';

type Step = 'site' | 'login';

function useStyles() {
  const { colors } = useTheme();
  return useMemo(() => StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: spacing.md + 4,
      paddingVertical: spacing.xl,
    },
    header: {
      alignItems: 'center',
      marginBottom: spacing.lg + 4,
    },
    logo: {
      width: 160,
      height: 45,
      marginBottom: spacing.lg + 4,
    },
    heading: {
      fontSize: 30,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.5,
      textAlign: 'center',
    },
    subheading: {
      fontSize: fontSize.sm + 1,
      color: colors.textSecondary,
      textAlign: 'center',
      marginTop: spacing.sm,
      lineHeight: 21,
      paddingHorizontal: spacing.md,
    },
    form: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 20,
      ...cardShadow(colors),
    },
    stepLabel: {
      fontSize: fontSize.lg,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.2,
    },
    siteInfoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.primarySoft,
      borderRadius: radius.md,
      paddingVertical: 10,
      paddingLeft: 10,
      paddingRight: 14,
      marginTop: spacing.md,
    },
    siteIconTile: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.sm + 4,
    },
    siteInfoLeft: {
      flex: 1,
      marginRight: spacing.md,
    },
    siteCaption: {
      fontSize: fontSize.xs,
      color: colors.textSecondary,
    },
    siteUrlText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
      marginTop: 1,
    },
    changeLink: {
      fontSize: fontSize.sm,
      color: colors.primary,
      fontWeight: '700',
    },
    label: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
      marginBottom: spacing.sm,
      marginTop: spacing.md + 2,
    },
    input: {
      minHeight: 52,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      fontSize: fontSize.md,
      backgroundColor: colors.surface,
      color: colors.text,
    },
    passwordWrap: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
    },
    passwordInput: {
      flex: 1,
      minHeight: 50,
      paddingHorizontal: spacing.md,
      fontSize: fontSize.md,
      color: colors.text,
    },
    eyeBtn: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 4,
    },
    hint: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: spacing.sm + 2,
      lineHeight: 19,
    },
    statusText: {
      fontSize: fontSize.sm,
      fontWeight: '600',
      color: colors.success,
      marginTop: spacing.sm,
    },
    button: {
      minHeight: 54,
      backgroundColor: colors.primary,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: spacing.lg,
      ...cardShadow(colors, 'raised'),
    },
    buttonDisabled: {
      opacity: 0.6,
    },
    buttonText: {
      color: '#fff',
      fontSize: fontSize.md,
      fontWeight: '800',
    },
    buttonArrow: {
      position: 'absolute',
      right: spacing.lg,
    },
    dividerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
    },
    dividerLine: {
      flex: 1,
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.border,
    },
    dividerText: {
      marginHorizontal: spacing.sm + 4,
      fontSize: fontSize.xs,
      color: colors.textLight,
    },
    biometricButton: {
      minHeight: 54,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primarySoft,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.lg,
      marginTop: spacing.sm,
    },
    biometricIcon: {
      marginRight: spacing.sm,
    },
    biometricText: {
      fontSize: fontSize.md,
      fontWeight: '700',
      color: colors.primary,
    },
  }), [colors]);
}

export default function LoginScreen() {
  const { connectSite, login, loginWithBiometric } = useAuth();
  const toast = useToast();
  const { colors } = useTheme();
  const styles = useStyles();
  const [step, setStep] = useState<Step>('login');
  const [siteUrl, setSiteUrl] = useState(process.env.EXPO_PUBLIC_DEFAULT_SITE_URL || 'https://hr.welabs.dev');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [siteStatus, setSiteStatus] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    (async () => {
      const creds = await getCredentials();
      const savedUrl = creds?.siteUrl || (await getLastSiteUrl());
      if (savedUrl) {
        setSiteUrl(savedUrl);
        setStep('login');
      }
    })();
  }, []);

  async function handleConnect() {
    const trimmed = siteUrl.trim();
    if (!trimmed) {
      toast.warning('Missing URL', 'Please enter your WordPress site URL');
      return;
    }

    // Auto-prepend https:// if missing
    let url = trimmed;
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = `https://${url}`;
      setSiteUrl(url);
    }

    setLoading(true);
    setSiteStatus('Connecting to site...');

    try {
      const result = await connectSite(url);

      if (result.error) {
        toast.error('Connection Failed', result.error);
        setSiteStatus('');
        return;
      }

      await saveLastSiteUrl(url);
      setSiteStatus('WP-ERP detected');
      setStep('login');
    } catch (error: any) {
      toast.error('Connection Failed', error?.message || 'Could not connect to site. Please check the URL.');
      setSiteStatus('');
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin() {
    if (!username || !password) {
      toast.warning('Missing Credentials', 'Please enter your username and password');
      return;
    }

    setLoading(true);
    try {
      await login(siteUrl, username, password);
    } catch (error: any) {
      const message =
        error?.response?.status === 401
          ? 'Invalid username or password'
          : error?.message || 'Login failed. Please try again.';
      toast.error('Login Failed', message);
    } finally {
      setLoading(false);
    }
  }

  async function handleBiometricLogin() {
    setLoading(true);
    try {
      await loginWithBiometric();
    } catch (e: any) {
      toast.error('Biometric Failed', e?.message ?? 'Could not authenticate');
    } finally {
      setLoading(false);
    }
  }

  function handleBackToSite() {
    setStep('site');
    setUsername('');
    setPassword('');
    setSiteStatus('');
  }

  return (
    <SafeAreaView style={styles.container}>
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Image source={require('../../../assets/logo.png')} style={styles.logo} resizeMode="contain" />
          <Text style={styles.heading}>
            {step === 'site' ? "Let's get started" : 'Welcome back'}
          </Text>
          <Text style={styles.subheading}>
            {step === 'site'
              ? 'Connect your company site to access your HR workspace.'
              : 'Sign in to check your leave, attendance and team updates.'}
          </Text>
        </View>

        {step === 'site' ? (
          <View style={styles.form}>
            <Text style={styles.stepLabel}>Connect Your Site</Text>

            <Text style={styles.label}>WordPress Site URL</Text>
            <TextInput
              style={styles.input}
              placeholder="https://your-site.com"
              placeholderTextColor={colors.textLight}
              value={siteUrl}
              onChangeText={setSiteUrl}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              editable={!loading}
            />

            <Text style={styles.hint}>
              Enter your WordPress site URL. The site must have WP-ERP plugin
              active and HTTPS enabled.
            </Text>

            {siteStatus ? (
              <Text style={styles.statusText}>{siteStatus}</Text>
            ) : null}

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleConnect}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Connect</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.form}>
            <Text style={styles.stepLabel}>Log In</Text>
            <View style={styles.siteInfoRow}>
              <View style={styles.siteIconTile}>
                <Feather name="globe" size={18} color={colors.primary} />
              </View>
              <View style={styles.siteInfoLeft}>
                <Text style={styles.siteCaption}>Signing in to</Text>
                <Text style={styles.siteUrlText} numberOfLines={1}>
                  {siteUrl}
                </Text>
              </View>
              <TouchableOpacity onPress={handleBackToSite} hitSlop={8}>
                <Text style={styles.changeLink}>Change</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Username</Text>
            <TextInput
              style={styles.input}
              placeholder="Email or phone number"
              placeholderTextColor={colors.textLight}
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
            />

            <Text style={styles.label}>Password</Text>
            <View style={styles.passwordWrap}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Enter your password"
                placeholderTextColor={colors.textLight}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!loading}
              />
              <TouchableOpacity
                style={styles.eyeBtn}
                onPress={() => setShowPassword((v) => !v)}
                activeOpacity={0.6}
              >
                <Feather
                  name={showPassword ? 'eye-off' : 'eye'}
                  size={18}
                  color={colors.textLight}
                />
              </TouchableOpacity>
            </View>

            <Text style={styles.hint}>
              Use your WordPress login credentials to sign in.
            </Text>

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Text style={styles.buttonText}>Log In</Text>
                  <Feather name="arrow-right" size={18} color="rgba(255,255,255,0.75)" style={styles.buttonArrow} />
                </>
              )}
            </TouchableOpacity>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or</Text>
              <View style={styles.dividerLine} />
            </View>

            <TouchableOpacity
              style={[styles.biometricButton, loading && styles.buttonDisabled]}
              onPress={handleBiometricLogin}
              disabled={loading}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="fingerprint" size={20} color={colors.primary} style={styles.biometricIcon} />
              <Text style={styles.biometricText}>Log In With Biometric</Text>
            </TouchableOpacity>

          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
