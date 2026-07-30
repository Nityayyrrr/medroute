import React, { useRef, useState } from 'react';
import {
    View, Text, TextInput, TouchableOpacity,
    StyleSheet, Animated, Easing, StatusBar,
    Modal, KeyboardAvoidingView, Platform,
    Dimensions, TouchableWithoutFeedback
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Phone, Lock, Eye, EyeOff, X, Send } from 'lucide-react-native';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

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

export default function DriverLogin() {
    const router = useRouter();

    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const [resetPhone, setResetPhone] = useState('');
    const [sheetVisible, setSheetVisible] = useState(false);
    const [sent, setSent] = useState(false);

    // Entrance animation
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(30)).current;

    // Bottom sheet animation
    const sheetTranslateY = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
    const backdropOpacity = useRef(new Animated.Value(0)).current;

    React.useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1, duration: 600, useNativeDriver: true,
            }),
            Animated.spring(slideAnim, {
                toValue: 0, tension: 80, friction: 10, useNativeDriver: true,
            }),
        ]).start();
    }, []);

    const openSheet = () => {
        setSent(false);
        setSheetVisible(true);
        requestAnimationFrame(() => {
            Animated.parallel([
                Animated.timing(backdropOpacity, {
                    toValue: 1, duration: 250, useNativeDriver: true,
                }),
                Animated.spring(sheetTranslateY, {
                    toValue: 0,
                    tension: 65,
                    friction: 11,
                    useNativeDriver: true,
                }),
            ]).start();
        });
    };

    const closeSheet = () => {
        Animated.parallel([
            Animated.timing(backdropOpacity, {
                toValue: 0, duration: 200, useNativeDriver: true,
            }),
            Animated.timing(sheetTranslateY, {
                toValue: SCREEN_HEIGHT,
                duration: 250,
                easing: Easing.in(Easing.cubic),
                useNativeDriver: true,
            }),
        ]).start(() => {
            setSheetVisible(false);
            setResetPhone('');
        });
    };

    const handleSendReset = () => {
        // TODO: hook up OTP / reset API call here
        setSent(true);
    };

    const handleLogin = () => {
        router.push('/(driver)/dashboard');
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
                <Animated.View
                    style={[s.content, {
                        opacity: fadeAnim,
                        transform: [{ translateY: slideAnim }],
                    }]}
                >
                    {/* Header */}
                    <View style={s.header}>
                        <Text style={s.logo}>MedRoute</Text>
                        <Text style={s.tagline}>DRIVER SIGN IN</Text>
                    </View>

                    {/* Form Card */}
                    <View style={s.formCard}>
                        <Text style={s.label}>Mobile Number</Text>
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
                            />
                        </View>

                        <Text style={[s.label, { marginTop: 18 }]}>Password</Text>
                        <View style={s.inputRow}>
                            <Lock color={colors.textMuted} size={18} strokeWidth={2} />
                            <TextInput
                                style={s.input}
                                placeholder="Enter your password"
                                placeholderTextColor={colors.textMuted}
                                secureTextEntry={!showPassword}
                                value={password}
                                onChangeText={setPassword}
                            />
                            <TouchableOpacity
                                onPress={() => setShowPassword((v) => !v)}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            >
                                {showPassword
                                    ? <EyeOff color={colors.textMuted} size={18} strokeWidth={2} />
                                    : <Eye color={colors.textMuted} size={18} strokeWidth={2} />}
                            </TouchableOpacity>
                        </View>

                        <TouchableOpacity
                            style={s.forgotWrap}
                            onPress={openSheet}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                            <Text style={s.forgotText}>Forgot Password?</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={s.loginBtn}
                            activeOpacity={0.85}
                            onPress={handleLogin}
                        >
                            <Text style={s.loginBtnText}>Login</Text>
                        </TouchableOpacity>
                    </View>

                    <View style={s.footer}>
                        <Text style={s.footerText}>Don't have an account? </Text>
                        <TouchableOpacity onPress={() => router.push('/(driver)/signup')}>
                            <Text style={s.footerLink}>Sign Up</Text>
                        </TouchableOpacity>
                    </View>
                </Animated.View>
            </KeyboardAvoidingView>

            {/* Forgot Password — half-screen bottom sheet */}
            <Modal
                visible={sheetVisible}
                transparent
                animationType="none"
                onRequestClose={closeSheet}
                statusBarTranslucent
            >
                <View style={s.modalRoot}>
                    <TouchableWithoutFeedback onPress={closeSheet}>
                        <Animated.View
                            style={[s.backdrop, { opacity: backdropOpacity }]}
                        />
                    </TouchableWithoutFeedback>

                    <Animated.View
                        style={[
                            s.sheet,
                            { transform: [{ translateY: sheetTranslateY }] },
                        ]}
                    >
                        <View style={s.sheetHandle} />

                        <View style={s.sheetHeaderRow}>
                            <Text style={s.sheetTitle}>Reset Password</Text>
                            <TouchableOpacity
                                onPress={closeSheet}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            >
                                <X color={colors.textMuted} size={22} strokeWidth={2} />
                            </TouchableOpacity>
                        </View>

                        {!sent ? (
                            <>
                                <Text style={s.sheetSub}>
                                    Enter your registered mobile number. We'll send you an OTP to reset your password.
                                </Text>

                                <Text style={[s.label, { marginTop: 22 }]}>Mobile Number</Text>
                                <View style={s.inputRow}>
                                    <Phone color={colors.textMuted} size={18} strokeWidth={2} />
                                    <TextInput
                                        style={s.input}
                                        placeholder="Enter your mobile number"
                                        placeholderTextColor={colors.textMuted}
                                        keyboardType="phone-pad"
                                        maxLength={10}
                                        value={resetPhone}
                                        onChangeText={setResetPhone}
                                        autoFocus
                                    />
                                </View>

                                <TouchableOpacity
                                    style={[
                                        s.loginBtn,
                                        { marginTop: 28, opacity: resetPhone.length === 10 ? 1 : 0.5 },
                                    ]}
                                    activeOpacity={0.85}
                                    disabled={resetPhone.length !== 10}
                                    onPress={handleSendReset}
                                >
                                    <Send color="#FFFFFF" size={16} strokeWidth={2.2} />
                                    <Text style={[s.loginBtnText, { marginLeft: 8 }]}>Send OTP</Text>
                                </TouchableOpacity>
                            </>
                        ) : (
                            <View style={s.sentWrap}>
                                <View style={s.sentIconWrap}>
                                    <Send color={colors.success} size={28} strokeWidth={2} />
                                </View>
                                <Text style={s.sentTitle}>OTP Sent</Text>
                                <Text style={s.sheetSub}>
                                    A verification code has been sent to {resetPhone}. Enter it on the next screen to set a new password.
                                </Text>

                                <TouchableOpacity
                                    style={[s.loginBtn, { marginTop: 24 }]}
                                    activeOpacity={0.85}
                                    onPress={() => {
                                        closeSheet();
                                        // router.push({ pathname: '/(auth)/verify-otp', params: { phone: resetPhone } });
                                    }}
                                >
                                    <Text style={s.loginBtnText}>Continue</Text>
                                </TouchableOpacity>
                            </View>
                        )}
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
    content: {
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: 24,
    },
    header: {
        alignItems: 'center',
        marginBottom: 36,
    },
    logo: {
        fontSize: 30,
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
        padding: 22,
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

    forgotWrap: {
        alignSelf: 'flex-end',
        marginTop: 12,
        marginBottom: 22,
    },
    forgotText: {
        color: colors.secondary,
        fontSize: 13,
        fontWeight: '600',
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

    footer: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: 28,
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

    modalRoot: {
        flex: 1,
        justifyContent: 'flex-end',
    },
    backdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.55)',
    },
    sheet: {
        height: SCREEN_HEIGHT * 0.5,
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
    sheetTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: '#FFFFFF',
    },
    sheetSub: {
        fontSize: 13,
        color: colors.textMuted,
        lineHeight: 19,
        marginTop: 8,
    },

    sentWrap: {
        alignItems: 'center',
        marginTop: 20,
    },
    sentIconWrap: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: 'rgba(46, 204, 113, 0.15)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 14,
    },
    sentTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#FFFFFF',
        marginBottom: 6,
    },
});