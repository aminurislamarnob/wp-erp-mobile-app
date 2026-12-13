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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../components/Toast';
import { spacing, fontSize, radius } from '../../constants/theme';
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
      paddingBottom: spacing.xl,
    },
    // Brand panel across the top; the form card overlaps its bottom edge.
    hero: {
      paddingHorizontal: spacing.lg,
      paddingBottom: HERO_OVERLAP + spacing.lg + 4,
      alignItems: 'center',
      overflow: 'hidden',
    },
    // weLabs mark only (white), no wordmark.
    logo: {
      width: 56,
      height: 56,
      marginTop: spacing.lg,
      marginBottom: spacing.lg,
    },
    heading: {
      fontSize: 28,
      fontWeight: '800',
      color: '#fff',
      textAlign: 'center',
      lineHeight: 36,
      letterSpacing: -0.4,
    },
    subheading: {
      fontSize: fontSize.sm + 1,
      color: 'rgba(255,255,255,0.8)',
      textAlign: 'center',
      marginTop: spacing.sm,
      lineHeight: 21,
      paddingHorizontal: spacing.md,
    },
    form: {
      marginTop: -HERO_OVERLAP,
      marginHorizontal: spacing.md + 4,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: 20,
    },
    field: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      backgroundColor: colors.surface,
      paddingLeft: spacing.md,
      marginTop: spacing.sm + 4,
    },
    fieldFirst: {
      marginTop: 0,
    },
    fieldIcon: {
      marginRight: spacing.sm + 2,
    },
    input: {
      flex: 1,
      minHeight: 50,
      paddingRight: spacing.md,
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
      minHeight: 52,
      backgroundColor: colors.primary,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 20,
    },
    buttonDisabled: {
      opacity: 0.6,
    },
    buttonText: {
      color: '#fff',
      fontSize: fontSize.md,
      fontWeight: '700',
    },
    buttonArrow: {
      position: 'absolute',
      right: spacing.lg,
    },
    // Outlined secondary sign-in, like a "Continue with…" provider button.
    altButton: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.lg,
    },
    altIcon: {
      marginRight: spacing.sm,
    },
    altText: {
      fontSize: fontSize.md,
      fontWeight: '700',
      color: colors.text,
    },
    dividerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginVertical: 20,
    },
    dividerLine: {
      flex: 1,
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.border,
    },
    dividerText: {
      marginHorizontal: spacing.sm + 4,
      fontSize: 13,
      color: colors.textSecondary,
    },
    siteFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    siteFooterText: {
      fontSize: 13,
      color: colors.textSecondary,
      flexShrink: 1,
    },
    siteFooterHost: {
      fontWeight: '700',
      color: colors.text,
    },
    changeLink: {
      fontSize: 13,
      color: colors.primary,
      fontWeight: '700',
      marginLeft: spacing.sm,
    },
  }), [colors]);
}

/** How far the form card rides up over the brand panel. */
const HERO_OVERLAP = 110;

function hostOf(url: string) {
  return url.replace(/^https?:\/\//, '').replace(/\/+$/, '');
}

/** Faint grid and specks over the brand panel, like graph paper. */
function HeroPattern() {
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <Pattern id="loginGrid" width={32} height={32} patternUnits="userSpaceOnUse">
          <Path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={1} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#loginGrid)" />
      {SPECKS.map(([x, y, r], i) => (
        <Circle key={i} cx={`${x}%`} cy={`${y}%`} r={r} fill="rgba(255,255,255,0.35)" />
      ))}
    </Svg>
  );
}

const SPECKS: [number, number, number][] = [
  [8, 22, 1.2], [18, 64, 1], [27, 38, 1.4], [41, 12, 1], [56, 70, 1.2],
  [63, 30, 1], [74, 52, 1.4], [86, 18, 1.2], [92, 66, 1], [12, 84, 1], [48, 88, 1.2], [80, 86, 1],
];

export default function LoginScreen() {
  const { connectSite, login, loginWithBiometric } = useAuth();
  const toast = useToast();
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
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
    <View style={styles.container}>
    <StatusBar style="light" />
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <LinearGradient
          colors={[colors.primary, colors.primaryDark]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { paddingTop: insets.top + spacing.md }]}
        >
          <HeroPattern />
          <Image source={require('../../../assets/splash-icon.png')} style={styles.logo} resizeMode="contain" />
          <Text style={styles.heading}>
            {step === 'site' ? 'Connect your\ncompany site' : 'Sign in to your\nAccount'}
          </Text>
          <Text style={styles.subheading}>
            {step === 'site'
              ? 'Enter your WordPress site address'
              : 'Enter your username and password'}
          </Text>
        </LinearGradient>

        {step === 'site' ? (
          <View style={styles.form}>
            <View style={[styles.field, styles.fieldFirst]}>
              <Feather name="globe" size={18} color={colors.textLight} style={styles.fieldIcon} />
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
                accessibilityLabel="WordPress site URL"
              />
            </View>

            <Text style={styles.hint}>
              The site must have the WP-ERP plugin active and HTTPS enabled.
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
            <View style={styles.siteFooter}>
              <Text style={styles.siteFooterText} numberOfLines={1}>
                Signing in to <Text style={styles.siteFooterHost}>{hostOf(siteUrl)}</Text>
              </Text>
              <TouchableOpacity onPress={handleBackToSite} hitSlop={8}>
                <Text style={styles.changeLink}>Change</Text>
              </TouchableOpacity>
            </View>
            <View style={[styles.field, styles.fieldFirst]}>
              <Feather name="user" size={18} color={colors.textLight} style={styles.fieldIcon} />
              <TextInput
                style={styles.input}
                placeholder="Username or email"
                placeholderTextColor={colors.textLight}
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!loading}
                accessibilityLabel="Username"
              />
            </View>

            <View style={styles.field}>
              <Feather name="lock" size={18} color={colors.textLight} style={styles.fieldIcon} />
              <TextInput
                style={styles.input}
                placeholder="Password"
                placeholderTextColor={colors.textLight}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!loading}
                accessibilityLabel="Password"
                onSubmitEditing={handleLogin}
              />
              <TouchableOpacity
                style={styles.eyeBtn}
                onPress={() => setShowPassword((v) => !v)}
                activeOpacity={0.6}
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              >
                <Feather
                  name={showPassword ? 'eye-off' : 'eye'}
                  size={18}
                  color={colors.textLight}
                />
              </TouchableOpacity>
            </View>

            <Text style={styles.hint}>
              Use your WordPress login credentials.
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
              style={[styles.altButton, loading && styles.buttonDisabled]}
              onPress={handleBiometricLogin}
              disabled={loading}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="fingerprint" size={22} color={colors.primary} style={styles.altIcon} />
              <Text style={styles.altText}>Continue with Biometric</Text>
            </TouchableOpacity>

          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
    </View>
  );
}
