import React, { useRef, useEffect } from 'react';
import {
    View, Text, TouchableOpacity,
    StyleSheet, Animated, Easing, StatusBar, Dimensions
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Stethoscope, Siren, Ambulance, Hospital } from 'lucide-react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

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
};

const AnimatedAmbulance = Animated.createAnimatedComponent(Ambulance);

export default function RolePickerScreen() {
    const router = useRouter();
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(30)).current;
    const patientAnim = useRef(new Animated.Value(0)).current;
    const driverAnim = useRef(new Animated.Value(0)).current;
    const adminAnim = useRef(new Animated.Value(0)).current;
    const pulseAnim = useRef(new Animated.Value(1)).current;
    const footerAnim = useRef(new Animated.Value(0)).current;

    // Press-feedback scales — one per card
    const patientPress = useRef(new Animated.Value(1)).current;
    const driverPress = useRef(new Animated.Value(1)).current;
    const adminPress = useRef(new Animated.Value(1)).current;

    // Ambulance icon wobble
    const wobbleAnim = useRef(new Animated.Value(0)).current;

    // SOS glow pulse (border/shadow opacity)
    const glowAnim = useRef(new Animated.Value(0.4)).current;

    useEffect(() => {
        // Header fade in
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1, duration: 600, useNativeDriver: true,
            }),
            Animated.spring(slideAnim, {
                toValue: 0, tension: 80, friction: 10, useNativeDriver: true,
            }),
        ]).start();

        // Card staggered animations
        const cardAnims = [patientAnim, driverAnim, adminAnim];
        cardAnims.forEach((anim, i) => {
            Animated.spring(anim, {
                toValue: 1,
                delay: 300 + i * 150,
                tension: 60,
                friction: 10,
                useNativeDriver: true,
            }).start();
        });

        // Footer fades in last, after cards settle
        Animated.timing(footerAnim, {
            toValue: 1,
            duration: 500,
            delay: 900,
            useNativeDriver: true,
        }).start();

        // SOS pulse loop (scale)
        Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, {
                    toValue: 1.08, duration: 1000,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
                Animated.timing(pulseAnim, {
                    toValue: 1, duration: 1000,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
            ])
        ).start();

        // SOS glow loop (opacity — pairs with the scale pulse)
        Animated.loop(
            Animated.sequence([
                Animated.timing(glowAnim, {
                    toValue: 0.9, duration: 1000,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
                Animated.timing(glowAnim, {
                    toValue: 0.4, duration: 1000,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
            ])
        ).start();

        // Ambulance icon gentle wobble (rotate back and forth)
        Animated.loop(
            Animated.sequence([
                Animated.timing(wobbleAnim, {
                    toValue: 1, duration: 180,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
                Animated.timing(wobbleAnim, {
                    toValue: -1, duration: 360,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
                Animated.timing(wobbleAnim, {
                    toValue: 0, duration: 180,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
                // pause between wobbles so it doesn't feel jittery
                Animated.delay(2200),
            ])
        ).start();
    }, []);

    const animStyle = (anim) => ({
        opacity: anim,
        transform: [
            { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) },
            { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
        ],
    });

    // Press-in/press-out handlers — shared spring config for a snappy, tactile feel
    const onPressIn = (anim) => {
        Animated.spring(anim, {
            toValue: 0.95,
            useNativeDriver: true,
            speed: 40,
            bounciness: 6,
        }).start();
    };
    const onPressOut = (anim) => {
        Animated.spring(anim, {
            toValue: 1,
            useNativeDriver: true,
            speed: 30,
            bounciness: 8,
        }).start();
    };

    const wobbleRotate = wobbleAnim.interpolate({
        inputRange: [-1, 0, 1],
        outputRange: ['-8deg', '0deg', '8deg'],
    });

    return (
        <View style={s.container}>
            <LinearGradient
                colors={[colors.bgPrimary, colors.bgGradientEnd]}
                style={StyleSheet.absoluteFill}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
            />
            <StatusBar barStyle="light-content" backgroundColor={colors.bgPrimary} />

            {/* Header */}
            <Animated.View
                style={[s.header, {
                    opacity: fadeAnim,
                    transform: [{ translateY: slideAnim }],
                }]}
            >
                <View style={s.headerRow}>
                    <Stethoscope color={colors.primary} size={30} strokeWidth={2.2} />
                    <Text style={s.logo}>MedRoute</Text>
                </View>
                <Text style={s.tagline}>
                    EMERGENCY AMBULANCE COORDINATION
                </Text>
            </Animated.View>

            {/* Role Selection */}
            <View style={s.mainContent}>
                <Text style={s.sectionLabel}>SELECT YOUR ROLE</Text>

                {/* Patient Card — Full Width */}
                <Animated.View style={[animStyle(patientAnim), { transform: [...animStyle(patientAnim).transform, { scale: pulseAnim }] }]}>
                    <Animated.View style={{ transform: [{ scale: patientPress }] }}>
                        <TouchableOpacity
                            style={[s.glassCard, s.patientCard]}
                            onPress={() => router.push('/(patient)')}
                            onPressIn={() => onPressIn(patientPress)}
                            onPressOut={() => onPressOut(patientPress)}
                            activeOpacity={0.85}
                        >
                            <View style={s.patientAccent} />
                            <Animated.View style={{ opacity: glowAnim }} pointerEvents="none">
                                <View style={s.patientGlowRing} />
                            </Animated.View>
                            <View style={s.patientIconWrap}>
                                <Siren color="#FFFFFF" size={48} strokeWidth={2} />
                            </View>
                            <Text style={s.patientTitle}>Patient</Text>
                            <Text style={s.patientSub}>I need emergency help</Text>
                        </TouchableOpacity>
                    </Animated.View>
                </Animated.View>

                {/* Driver + Admin — Side by Side */}
                <View style={s.gridRow}>
                    <Animated.View style={[s.gridItem, animStyle(driverAnim)]}>
                        <Animated.View style={{ transform: [{ scale: driverPress }] }}>
                            <TouchableOpacity
                                style={[s.glassCard, s.squareCard]}
                                onPress={() => router.push('/(driver)')}
                                onPressIn={() => onPressIn(driverPress)}
                                onPressOut={() => onPressOut(driverPress)}
                                activeOpacity={0.85}
                            >
                                <View style={[s.squareAccent, { backgroundColor: colors.warning }]} />
                                <View style={s.squareIconWrap}>
                                    <AnimatedAmbulance
                                        color={colors.warning}
                                        size={36}
                                        strokeWidth={2}
                                        style={{ transform: [{ rotate: wobbleRotate }] }}
                                    />
                                </View>
                                <Text style={s.squareTitle}>Driver</Text>
                                <Text style={s.squareSub}>Ambulance Staff</Text>
                            </TouchableOpacity>
                        </Animated.View>
                    </Animated.View>

                    <Animated.View style={[s.gridItem, animStyle(adminAnim)]}>
                        <Animated.View style={{ transform: [{ scale: adminPress }] }}>
                            <TouchableOpacity
                                style={[s.glassCard, s.squareCard]}
                                onPress={() => router.push('/(hospital)')}
                                onPressIn={() => onPressIn(adminPress)}
                                onPressOut={() => onPressOut(adminPress)}
                                activeOpacity={0.85}
                            >
                                <View style={[s.squareAccent, { backgroundColor: colors.secondary }]} />
                                <View style={s.squareIconWrap}>
                                    <Hospital color={colors.secondary} size={36} strokeWidth={2} />
                                </View>
                                <Text style={s.squareTitle}>Admin</Text>
                                <Text style={s.squareSub}>Hospital Management</Text>
                            </TouchableOpacity>
                        </Animated.View>
                    </Animated.View>
                </View>
            </View>

            {/* Footer */}
            <Animated.View style={[s.footer, { opacity: footerAnim }]}>
                <Text style={s.footerText}>
                    All roles share a real-time connection for faster emergency response
                </Text>
            </Animated.View>
        </View>
    );
}

const s = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.bgPrimary,
        justifyContent: 'space-between',
        paddingHorizontal: 20,
    },
    header: {
        alignItems: 'center',
        paddingTop: 64,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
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
    mainContent: {
        flex: 1,
        justifyContent: 'center',
        gap: 16,
    },
    sectionLabel: {
        fontSize: 12,
        color: colors.textMuted,
        fontWeight: '600',
        letterSpacing: 2,
        textAlign: 'center',
        marginBottom: 8,
        opacity: 0.6,
    },

    // Glass card base
    glassCard: {
        backgroundColor: colors.glassBg,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.glassBorder,
        overflow: 'hidden',
    },

    // Patient (full width, tall)
    patientCard: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 36,
        paddingHorizontal: 20,
        borderBottomWidth: 4,
        borderBottomColor: colors.primary,
    },
    patientAccent: {
        position: 'absolute',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(230, 57, 70, 0.04)',
    },
    patientGlowRing: {
        position: 'absolute',
        top: -2, left: -2, right: -2, bottom: -2,
        borderRadius: 18,
        borderWidth: 2,
        borderColor: colors.primary,
    },
    patientIconWrap: {
        width: 88,
        height: 88,
        borderRadius: 44,
        backgroundColor: 'rgba(230, 57, 70, 0.18)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
    },
    patientTitle: {
        fontSize: 28,
        fontWeight: '700',
        color: '#FFFFFF',
        marginBottom: 4,
    },
    patientSub: {
        fontSize: 15,
        color: colors.textMuted,
        fontWeight: '500',
    },

    // Grid row for Driver + Admin
    gridRow: {
        flexDirection: 'row',
        gap: 16,
    },
    gridItem: {
        flex: 1,
    },

    // Square cards
    squareCard: {
        alignItems: 'center',
        justifyContent: 'center',
        aspectRatio: 1,
        paddingVertical: 20,
        paddingHorizontal: 12,
        borderBottomWidth: 4,
    },
    squareAccent: {
        position: 'absolute',
        bottom: 0, left: 0, right: 0,
        height: 4,
    },
    squareIconWrap: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: 'rgba(255, 255, 255, 0.06)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    squareTitle: {
        fontSize: 22,
        fontWeight: '700',
        color: '#FFFFFF',
        marginBottom: 2,
    },
    squareSub: {
        fontSize: 11,
        color: colors.textMuted,
        fontWeight: '500',
        opacity: 0.7,
    },

    // Footer
    footer: {
        paddingBottom: 48,
        alignItems: 'center',
    },
    footerText: {
        fontSize: 12,
        color: colors.textMuted,
        textAlign: 'center',
        lineHeight: 18,
        opacity: 0.5,
        maxWidth: 260,
    },
});