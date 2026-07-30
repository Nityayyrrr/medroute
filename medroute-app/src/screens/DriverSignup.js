import React, { useRef, useState, useEffect } from 'react';
import {
    View, Text, TextInput, TouchableOpacity,
    StyleSheet, Animated, Easing, StatusBar,
    KeyboardAvoidingView, Platform, ScrollView, Image, Alert,
    Modal, Dimensions, TouchableWithoutFeedback
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import {
    User, Phone, Lock, Eye, EyeOff,
    IdCard, Camera, Car, CheckCircle2, X, ShieldCheck
} from 'lucide-react-native';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;

const colors = {
    bgPrimary: '#1A1B26',
    bgGradientEnd: '#03045E',
    surface: '#2B2D42',
    primary: '#E63946',
    secondary: '#00B4D8',
    success: '#2ECC71',
    warning: '#FFB703',
    textPrimary: '#F1FAEE',
    textMuted: '#8D99AE',
    glassBg: 'rgba(43, 45, 66, 0.6)',
    glassBorder: 'rgba(255, 255, 255, 0.08)',
    inputBg: 'rgba(255, 255, 255, 0.06)',
};

export default function DriverSignup() {
    const router = useRouter();

    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    const [licenseNumber, setLicenseNumber] = useState('');
    const [vehicleNumber, setVehicleNumber] = useState('');
    const [licenseImage, setLicenseImage] = useState(null);

    const [submitting, setSubmitting] = useState(false);

    // ── Phone verification state ──────────────────────────────
    const [phoneVerified, setPhoneVerified] = useState(false);
    const [verifiedPhone, setVerifiedPhone] = useState(''); // tracks which number was verified
    const [otpSheetVisible, setOtpSheetVisible] = useState(false);
    const [otpDigits, setOtpDigits] = useState(Array(OTP_LENGTH).fill(''));
    const [otpSending, setOtpSending] = useState(false);
    const [otpVerifying, setOtpVerifying] = useState(false);
    const [otpError, setOtpError] = useState('');
    const [resendTimer, setResendTimer] = useState(RESEND_SECONDS);
    const otpInputRefs = useRef([]);

    // If the user edits the phone number after verifying, invalidate verification
    useEffect(() => {
        if (phoneVerified && phone !== verifiedPhone) {
            setPhoneVerified(false);
        }
    }, [phone]);

    // Resend countdown
    useEffect(() => {
        if (!otpSheetVisible) return;
        if (resendTimer <= 0) return;
        const t = setTimeout(() => setResendTimer((v) => v - 1), 1000);
        return () => clearTimeout(t);
    }, [otpSheetVisible, resendTimer]);

    // Entrance animation
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(30)).current;

    // Section stagger
    const section1Anim = useRef(new Animated.Value(0)).current;
    const section2Anim = useRef(new Animated.Value(0)).current;

    // Submit button press feedback
    const submitScale = useRef(new Animated.Value(1)).current;

    // Verify button press feedback
    const verifyBtnScale = useRef(new Animated.Value(1)).current;

    // Upload box pulse (draws attention until filled)
    const uploadPulse = useRef(new Animated.Value(1)).current;

    // OTP sheet animation
    const sheetTranslateY = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
    const backdropOpacity = useRef(new Animated.Value(0)).current;

    // Verified badge pop
    const verifiedBadgeScale = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1, duration: 600, useNativeDriver: true,
            }),
            Animated.spring(slideAnim, {
                toValue: 0, tension: 80, friction: 10, useNativeDriver: true,
            }),
        ]).start();

        Animated.stagger(150, [
            Animated.spring(section1Anim, {
                toValue: 1, tension: 60, friction: 10, useNativeDriver: true,
            }),
            Animated.spring(section2Anim, {
                toValue: 1, tension: 60, friction: 10, useNativeDriver: true,
            }),
        ]).start();
    }, []);

    useEffect(() => {
        if (licenseImage) return;
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(uploadPulse, {
                    toValue: 1.03, duration: 900,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
                Animated.timing(uploadPulse, {
                    toValue: 1, duration: 900,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
            ])
        );
        loop.start();
        return () => loop.stop();
    }, [licenseImage]);

    useEffect(() => {
        if (phoneVerified) {
            Animated.spring(verifiedBadgeScale, {
                toValue: 1, tension: 200, friction: 8, useNativeDriver: true,
            }).start();
        } else {
            verifiedBadgeScale.setValue(0);
        }
    }, [phoneVerified]);

    const sectionStyle = (anim) => ({
        opacity: anim,
        transform: [
            { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) },
        ],
    });

    const onSubmitPressIn = () => {
        Animated.spring(submitScale, {
            toValue: 0.96, useNativeDriver: true, speed: 40, bounciness: 6,
        }).start();
    };
    const onSubmitPressOut = () => {
        Animated.spring(submitScale, {
            toValue: 1, useNativeDriver: true, speed: 30, bounciness: 8,
        }).start();
    };
    const onVerifyPressIn = () => {
        Animated.spring(verifyBtnScale, {
            toValue: 0.94, useNativeDriver: true, speed: 40, bounciness: 6,
        }).start();
    };
    const onVerifyPressOut = () => {
        Animated.spring(verifyBtnScale, {
            toValue: 1, useNativeDriver: true, speed: 30, bounciness: 8,
        }).start();
    };

    const pickLicenseImage = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('Permission needed', 'Please allow photo access to upload your license.');
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 0.7,
            allowsEditing: true,
            aspect: [4, 3],
        });
        if (!result.canceled) {
            setLicenseImage(result.assets[0].uri);
        }
    };

    // ── OTP sheet controls ─────────────────────────────────────
    const openOtpSheet = () => {
        if (phone.length !== 10) {
            Alert.alert('Invalid Number', 'Please enter a valid 10-digit mobile number first.');
            return;
        }
        setOtpDigits(Array(OTP_LENGTH).fill(''));
        setOtpError('');
        setResendTimer(RESEND_SECONDS);
        setOtpSheetVisible(true);
        sendOtp();

        requestAnimationFrame(() => {
            Animated.parallel([
                Animated.timing(backdropOpacity, {
                    toValue: 1, duration: 250, useNativeDriver: true,
                }),
                Animated.spring(sheetTranslateY, {
                    toValue: 0, tension: 65, friction: 11, useNativeDriver: true,
                }),
            ]).start();
        });
    };

    const closeOtpSheet = () => {
        Animated.parallel([
            Animated.timing(backdropOpacity, {
                toValue: 0, duration: 200, useNativeDriver: true,
            }),
            Animated.timing(sheetTranslateY, {
                toValue: SCREEN_HEIGHT, duration: 250,
                easing: Easing.in(Easing.cubic), useNativeDriver: true,
            }),
        ]).start(() => setOtpSheetVisible(false));
    };

    const sendOtp = () => {
        setOtpSending(true);
        setOtpError('');
        // TODO: hook up real OTP send API call here
        setTimeout(() => {
            setOtpSending(false);
            setResendTimer(RESEND_SECONDS);
        }, 900);
    };

    const handleOtpChange = (text, index) => {
        const digit = text.replace(/[^0-9]/g, '').slice(-1);
        const next = [...otpDigits];
        next[index] = digit;
        setOtpDigits(next);
        setOtpError('');

        if (digit && index < OTP_LENGTH - 1) {
            otpInputRefs.current[index + 1]?.focus();
        }
    };

    const handleOtpKeyPress = (e, index) => {
        if (e.nativeEvent.key === 'Backspace' && !otpDigits[index] && index > 0) {
            otpInputRefs.current[index - 1]?.focus();
        }
    };

    const handleVerifyOtp = () => {
        const code = otpDigits.join('');
        if (code.length !== OTP_LENGTH) {
            setOtpError('Please enter the complete 6-digit code.');
            return;
        }
        setOtpVerifying(true);
        setOtpError('');
        // TODO: hook up real OTP verify API call here
        setTimeout(() => {
            setOtpVerifying(false);
            // Demo: accept any complete 6-digit code as valid
            setPhoneVerified(true);
            setVerifiedPhone(phone);
            closeOtpSheet();
        }, 900);
    };

    const isFormValid =
        name.trim().length > 1 &&
        phone.length === 10 &&
        phoneVerified &&
        password.length >= 6 &&
        password === confirmPassword &&
        licenseNumber.trim().length > 4 &&
        vehicleNumber.trim().length > 3;

    const handleSignup = () => {
        if (!phoneVerified) {
            Alert.alert('Verify Mobile Number', 'Please verify your mobile number before continuing.');
            return;
        }
        if (!isFormValid) {
            Alert.alert('Incomplete Form', 'Please fill all fields correctly before continuing.');
            return;
        }
        setSubmitting(true);
        // TODO: hook up real signup API call here
        setTimeout(() => {
            setSubmitting(false);
            router.push('/(driver)');
        }, 1000);
    };

    return (
        <View style={s.container}>
            <LinearGradient
                colors={[colors.bgPrimary, colors.bgGradientEnd]}
                style={StyleSheet.absoluteFill}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
            />
            <StatusBar barStyle="light-content" backgroundColor={colors.bgPrimary} />

            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <ScrollView
                    contentContainerStyle={s.scrollContent}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    <Animated.View
                        style={{
                            opacity: fadeAnim,
                            transform: [{ translateY: slideAnim }],
                        }}
                    >
                        {/* Header */}
                        <View style={s.header}>
                            <Text style={s.logo}>MedRoute</Text>
                            <Text style={s.tagline}>DRIVER REGISTRATION</Text>
                        </View>

                        {/* Section 1 — Personal details */}
                        <Animated.View style={[s.formCard, sectionStyle(section1Anim)]}>
                            <View style={s.sectionHeaderRow}>
                                <User color={colors.primary} size={16} strokeWidth={2.2} />
                                <Text style={s.sectionHeading}>Personal Details</Text>
                            </View>

                            <Text style={s.label}>Full Name</Text>
                            <View style={s.inputRow}>
                                <User color={colors.textMuted} size={18} strokeWidth={2} />
                                <TextInput
                                    style={s.input}
                                    placeholder="Enter your full name"
                                    placeholderTextColor={colors.textMuted}
                                    value={name}
                                    onChangeText={setName}
                                />
                            </View>

                            <Text style={[s.label, { marginTop: 16 }]}>Mobile Number</Text>
                            <View style={s.inputRow}>
                                <Phone color={colors.textMuted} size={18} strokeWidth={2} />
                                <TextInput
                                    style={s.input}
                                    placeholder="Enter your mobile number"
                                    placeholderTextColor={colors.textMuted}
                                    keyboardType="phone-pad"
                                    maxLength={10}
                                    value={phone}
                                    onChangeText={setPhone}
                                    editable={!phoneVerified}
                                />

                                {phoneVerified ? (
                                    <Animated.View
                                        style={[
                                            s.verifiedBadge,
                                            { transform: [{ scale: verifiedBadgeScale }] },
                                        ]}
                                    >
                                        <CheckCircle2 color={colors.success} size={14} strokeWidth={2.4} />
                                        <Text style={s.verifiedBadgeText}>Verified</Text>
                                    </Animated.View>
                                ) : (
                                    <Animated.View style={{ transform: [{ scale: verifyBtnScale }] }}>
                                        <TouchableOpacity
                                            style={[
                                                s.verifyBtn,
                                                phone.length !== 10 && s.verifyBtnDisabled,
                                            ]}
                                            onPress={openOtpSheet}
                                            onPressIn={onVerifyPressIn}
                                            onPressOut={onVerifyPressOut}
                                            disabled={phone.length !== 10}
                                            activeOpacity={0.85}
                                        >
                                            <Text style={s.verifyBtnText}>Verify</Text>
                                        </TouchableOpacity>
                                    </Animated.View>
                                )}
                            </View>
                            {!phoneVerified && (
                                <Text style={s.helperText}>
                                    We'll send a one-time code to confirm this number
                                </Text>
                            )}

                            <Text style={[s.label, { marginTop: 16 }]}>Password</Text>
                            <View style={s.inputRow}>
                                <Lock color={colors.textMuted} size={18} strokeWidth={2} />
                                <TextInput
                                    style={s.input}
                                    placeholder="Create a password"
                                    placeholderTextColor={colors.textMuted}
                                    secureTextEntry={!showPassword}
                                    value={password}
                                    onChangeText={setPassword}
                                />
                                <TouchableOpacity onPress={() => setShowPassword(v => !v)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                    {showPassword
                                        ? <EyeOff color={colors.textMuted} size={18} strokeWidth={2} />
                                        : <Eye color={colors.textMuted} size={18} strokeWidth={2} />}
                                </TouchableOpacity>
                            </View>

                            <Text style={[s.label, { marginTop: 16 }]}>Confirm Password</Text>
                            <View style={s.inputRow}>
                                <Lock color={colors.textMuted} size={18} strokeWidth={2} />
                                <TextInput
                                    style={s.input}
                                    placeholder="Re-enter your password"
                                    placeholderTextColor={colors.textMuted}
                                    secureTextEntry={!showConfirm}
                                    value={confirmPassword}
                                    onChangeText={setConfirmPassword}
                                />
                                <TouchableOpacity onPress={() => setShowConfirm(v => !v)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                    {showConfirm
                                        ? <EyeOff color={colors.textMuted} size={18} strokeWidth={2} />
                                        : <Eye color={colors.textMuted} size={18} strokeWidth={2} />}
                                </TouchableOpacity>
                            </View>
                            {confirmPassword.length > 0 && password !== confirmPassword && (
                                <Text style={s.errorText}>Passwords do not match</Text>
                            )}
                        </Animated.View>

                        {/* Section 2 — License & vehicle */}
                        <Animated.View style={[s.formCard, { marginTop: 16 }, sectionStyle(section2Anim)]}>
                            <View style={s.sectionHeaderRow}>
                                <IdCard color={colors.secondary} size={16} strokeWidth={2.2} />
                                <Text style={s.sectionHeading}>Driving License</Text>
                            </View>

                            <Text style={s.label}>License Number</Text>
                            <View style={s.inputRow}>
                                <IdCard color={colors.textMuted} size={18} strokeWidth={2} />
                                <TextInput
                                    style={s.input}
                                    placeholder="e.g. MP09 20230012345"
                                    placeholderTextColor={colors.textMuted}
                                    autoCapitalize="characters"
                                    value={licenseNumber}
                                    onChangeText={setLicenseNumber}
                                />
                            </View>

                            <Text style={[s.label, { marginTop: 16 }]}>Vehicle Registration Number</Text>
                            <View style={s.inputRow}>
                                <Car color={colors.textMuted} size={18} strokeWidth={2} />
                                <TextInput
                                    style={s.input}
                                    placeholder="e.g. MH12 AB 4567"
                                    placeholderTextColor={colors.textMuted}
                                    autoCapitalize="characters"
                                    value={vehicleNumber}
                                    onChangeText={setVehicleNumber}
                                />
                            </View>

                            <Text style={[s.label, { marginTop: 16 }]}>Upload License Photo</Text>
                            <Animated.View style={{ transform: [{ scale: licenseImage ? 1 : uploadPulse }] }}>
                                <TouchableOpacity
                                    style={[s.uploadBox, licenseImage && s.uploadBoxFilled]}
                                    onPress={pickLicenseImage}
                                    activeOpacity={0.8}
                                >
                                    {licenseImage ? (
                                        <View style={s.uploadedRow}>
                                            <Image source={{ uri: licenseImage }} style={s.uploadedThumb} />
                                            <View style={{ flex: 1 }}>
                                                <View style={s.uploadedTitleRow}>
                                                    <CheckCircle2 color={colors.success} size={15} strokeWidth={2.2} />
                                                    <Text style={s.uploadedTitle}>License uploaded</Text>
                                                </View>
                                                <Text style={s.uploadedSub}>Tap to change photo</Text>
                                            </View>
                                        </View>
                                    ) : (
                                        <View style={s.uploadEmptyState}>
                                            <View style={s.uploadIconWrap}>
                                                <Camera color={colors.secondary} size={22} strokeWidth={2} />
                                            </View>
                                            <Text style={s.uploadText}>Tap to upload a clear photo of your license</Text>
                                            <Text style={s.uploadSubText}>JPG or PNG, max 5MB</Text>
                                        </View>
                                    )}
                                </TouchableOpacity>
                            </Animated.View>
                        </Animated.View>

                        {/* Submit */}
                        <Animated.View style={{ transform: [{ scale: submitScale }], marginTop: 22 }}>
                            <TouchableOpacity
                                style={[s.signupBtn, (!isFormValid || submitting) && s.signupBtnDisabled]}
                                activeOpacity={0.85}
                                onPress={handleSignup}
                                onPressIn={onSubmitPressIn}
                                onPressOut={onSubmitPressOut}
                                disabled={submitting}
                            >
                                <Text style={s.signupBtnText}>
                                    {submitting ? 'Creating Account…' : 'Create Driver Account'}
                                </Text>
                            </TouchableOpacity>
                        </Animated.View>

                        <View style={s.footer}>
                            <Text style={s.footerText}>Already registered? </Text>
                            <TouchableOpacity onPress={() => router.push('/(auth)/login')}>
                                <Text style={s.footerLink}>Log In</Text>
                            </TouchableOpacity>
                        </View>
                    </Animated.View>
                </ScrollView>
            </KeyboardAvoidingView>

            {/* OTP Verification — half-screen bottom sheet */}
            <Modal
                visible={otpSheetVisible}
                transparent
                animationType="none"
                onRequestClose={closeOtpSheet}
                statusBarTranslucent
            >
                <View style={s.modalRoot}>
                    <TouchableWithoutFeedback onPress={closeOtpSheet}>
                        <Animated.View style={[s.backdrop, { opacity: backdropOpacity }]} />
                    </TouchableWithoutFeedback>

                    <Animated.View
                        style={[s.sheet, { transform: [{ translateY: sheetTranslateY }] }]}
                    >
                        <View style={s.sheetHandle} />

                        <View style={s.sheetHeaderRow}>
                            <View style={s.sheetTitleRow}>
                                <ShieldCheck color={colors.secondary} size={20} strokeWidth={2.2} />
                                <Text style={s.sheetTitle}>Verify Mobile Number</Text>
                            </View>
                            <TouchableOpacity onPress={closeOtpSheet} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                <X color={colors.textMuted} size={22} strokeWidth={2} />
                            </TouchableOpacity>
                        </View>

                        <Text style={s.sheetSub}>
                            {otpSending
                                ? `Sending code to +91 ${phone}…`
                                : `Enter the 6-digit code sent to +91 ${phone}`}
                        </Text>

                        <View style={s.otpRow}>
                            {otpDigits.map((digit, i) => (
                                <TextInput
                                    key={i}
                                    ref={(ref) => (otpInputRefs.current[i] = ref)}
                                    style={[
                                        s.otpBox,
                                        digit && s.otpBoxFilled,
                                        otpError && s.otpBoxError,
                                    ]}
                                    value={digit}
                                    onChangeText={(t) => handleOtpChange(t, i)}
                                    onKeyPress={(e) => handleOtpKeyPress(e, i)}
                                    keyboardType="number-pad"
                                    maxLength={1}
                                    textAlign="center"
                                />
                            ))}
                        </View>

                        {otpError ? <Text style={s.errorText}>{otpError}</Text> : null}

                        <TouchableOpacity
                            style={[
                                s.loginBtn,
                                { marginTop: 22 },
                                otpVerifying && s.signupBtnDisabled,
                            ]}
                            activeOpacity={0.85}
                            onPress={handleVerifyOtp}
                            disabled={otpVerifying}
                        >
                            <Text style={s.loginBtnText}>
                                {otpVerifying ? 'Verifying…' : 'Verify & Continue'}
                            </Text>
                        </TouchableOpacity>

                        <View style={s.resendRow}>
                            {resendTimer > 0 ? (
                                <Text style={s.resendMuted}>
                                    Resend code in {resendTimer}s
                                </Text>
                            ) : (
                                <TouchableOpacity onPress={sendOtp} disabled={otpSending}>
                                    <Text style={s.resendActive}>
                                        {otpSending ? 'Resending…' : 'Resend Code'}
                                    </Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </Animated.View>
                </View>
            </Modal>
        </View>
    );
}

const s = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.bgPrimary,
    },
    scrollContent: {
        paddingHorizontal: 22,
        paddingTop: 56,
        paddingBottom: 40,
    },
    header: {
        alignItems: 'center',
        marginBottom: 26,
    },
    logo: {
        fontSize: 28,
        fontWeight: '700',
        color: '#FFB59F',
        letterSpacing: -0.5,
    },
    tagline: {
        fontSize: 12,
        color: colors.textMuted,
        marginTop: 8,
        fontWeight: '600',
        letterSpacing: 3,
        opacity: 0.8,
    },

    formCard: {
        backgroundColor: colors.glassBg,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: colors.glassBorder,
        padding: 20,
    },
    sectionHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 16,
    },
    sectionHeading: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: '700',
        letterSpacing: 0.3,
    },

    label: {
        fontSize: 12,
        color: colors.textMuted,
        fontWeight: '600',
        letterSpacing: 1,
        marginBottom: 8,
    },
    inputRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.inputBg,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: colors.glassBorder,
        paddingHorizontal: 14,
        height: 50,
        gap: 10,
    },
    input: {
        flex: 1,
        color: colors.textPrimary,
        fontSize: 15,
        height: '100%',
    },
    errorText: {
        color: colors.primary,
        fontSize: 11,
        marginTop: 6,
        fontWeight: '600',
    },
    helperText: {
        color: colors.textMuted,
        fontSize: 11,
        marginTop: 6,
    },

    verifyBtn: {
        backgroundColor: colors.secondary,
        borderRadius: 8,
        paddingHorizontal: 12,
        height: 30,
        alignItems: 'center',
        justifyContent: 'center',
    },
    verifyBtnDisabled: {
        backgroundColor: '#3A3D52',
    },
    verifyBtnText: {
        color: '#FFFFFF',
        fontSize: 12,
        fontWeight: '700',
    },
    verifiedBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: 'rgba(46, 204, 113, 0.15)',
        borderWidth: 1,
        borderColor: colors.success,
        borderRadius: 8,
        paddingHorizontal: 10,
        height: 26,
    },
    verifiedBadgeText: {
        color: colors.success,
        fontSize: 11,
        fontWeight: '700',
    },

    uploadBox: {
        backgroundColor: colors.inputBg,
        borderRadius: 14,
        borderWidth: 1.5,
        borderColor: colors.glassBorder,
        borderStyle: 'dashed',
        padding: 16,
    },
    uploadBoxFilled: {
        borderStyle: 'solid',
        borderColor: 'rgba(46, 204, 113, 0.4)',
        backgroundColor: 'rgba(46, 204, 113, 0.06)',
    },
    uploadEmptyState: {
        alignItems: 'center',
        paddingVertical: 6,
    },
    uploadIconWrap: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: 'rgba(0, 180, 216, 0.12)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 10,
    },
    uploadText: {
        color: colors.textPrimary,
        fontSize: 13,
        fontWeight: '600',
        textAlign: 'center',
    },
    uploadSubText: {
        color: colors.textMuted,
        fontSize: 11,
        marginTop: 4,
    },
    uploadedRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    uploadedThumb: {
        width: 56,
        height: 56,
        borderRadius: 10,
    },
    uploadedTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    uploadedTitle: {
        color: '#FFFFFF',
        fontSize: 13,
        fontWeight: '700',
    },
    uploadedSub: {
        color: colors.textMuted,
        fontSize: 11,
        marginTop: 3,
    },

    signupBtn: {
        backgroundColor: colors.primary,
        borderRadius: 12,
        height: 52,
        alignItems: 'center',
        justifyContent: 'center',
    },
    signupBtnDisabled: {
        backgroundColor: '#3A3D52',
    },
    signupBtnText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '700',
    },

    footer: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: 22,
    },
    footerText: {
        color: colors.textMuted,
        fontSize: 13,
    },
    footerLink: {
        color: colors.secondary,
        fontSize: 13,
        fontWeight: '700',
    },

    // OTP Modal / bottom sheet
    modalRoot: {
        flex: 1,
        justifyContent: 'flex-end',
    },
    backdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.55)',
    },
    sheet: {
        height: SCREEN_HEIGHT * 0.48,
        backgroundColor: colors.surface,
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        paddingHorizontal: 22,
        paddingTop: 12,
        paddingBottom: 32,
        borderWidth: 1,
        borderColor: colors.glassBorder,
    },
    sheetHandle: {
        width: 42,
        height: 4,
        borderRadius: 2,
        backgroundColor: colors.textMuted,
        opacity: 0.4,
        alignSelf: 'center',
        marginBottom: 18,
    },
    sheetHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 6,
    },
    sheetTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    sheetTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#FFFFFF',
    },
    sheetSub: {
        fontSize: 13,
        color: colors.textMuted,
        lineHeight: 19,
        marginTop: 10,
    },

    otpRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 22,
    },
    otpBox: {
        width: 46,
        height: 54,
        borderRadius: 12,
        backgroundColor: colors.inputBg,
        borderWidth: 1.5,
        borderColor: colors.glassBorder,
        color: '#FFFFFF',
        fontSize: 20,
        fontWeight: '700',
    },
    otpBoxFilled: {
        borderColor: colors.secondary,
        backgroundColor: 'rgba(0, 180, 216, 0.08)',
    },
    otpBoxError: {
        borderColor: colors.primary,
    },

    loginBtn: {
        flexDirection: 'row',
        backgroundColor: colors.primary,
        borderRadius: 12,
        height: 52,
        alignItems: 'center',
        justifyContent: 'center',
    },
    loginBtnText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '700',
    },

    resendRow: {
        alignItems: 'center',
        marginTop: 16,
    },
    resendMuted: {
        color: colors.textMuted,
        fontSize: 12,
    },
    resendActive: {
        color: colors.secondary,
        fontSize: 12,
        fontWeight: '700',
    },
});