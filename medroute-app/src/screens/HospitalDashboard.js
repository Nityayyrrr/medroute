import React, { useState, useEffect, useRef } from 'react';
import {
    View, Text, TouchableOpacity,
    StyleSheet, ScrollView, Animated, Easing,
    StatusBar, Dimensions
} from 'react-native';
import { useSocket } from '@/contexts/SocketContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const HOSPITAL_ID = 'PASTE_YOUR_HOSPITAL_ID_HERE';

const colors = {
    bgPrimary: '#1A1B26',
    bgSecondary: '#2B2D42',
    bgTertiary: '#3A3D52',
    saffron: '#FFB703',
    green: '#2ECC71',
    blue: '#00B4D8',
    red: '#E63946',
    textPrimary: '#F1FAEE',
    textSecondary: '#8D99AE',
    border: '#3A3D52',
};

function BedBar({ value, max }) {
    const pct = value / max;
    let barColor = colors.green;
    if (pct <= 0.2) barColor = colors.red;
    else if (pct <= 0.5) barColor = colors.saffron;

    const widthAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.timing(widthAnim, {
            toValue: pct,
            duration: 500,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
        }).start();
    }, [value]);

    const width = widthAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['0%', '100%'],
    });

    return (
        <View style={s.bedBarWrap}>
            <Animated.View style={[s.bedBar, { width, backgroundColor: barColor }]} />
        </View>
    );
}

function StatCard({ label, value, color }) {
    return (
        <View style={s.statCard}>
            <Text style={s.statLabel}>{label}</Text>
            <Text style={[s.statNum, { color }]}>{value}</Text>
        </View>
    );
}

export default function HospitalDashboard() {
    const { socket, connected } = useSocket();
    const [beds, setBeds] = useState({ general: 24, icu: 12, trauma: 6 });
    const [incoming, setIncoming] = useState([]);
    const [tripsToday, setTripsToday] = useState(156);
    const [bumpKey, setBumpKey] = useState(null);

    const fadeAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.timing(fadeAnim, {
            toValue: 1, duration: 500, useNativeDriver: true,
        }).start();
    }, []);

    useEffect(() => {
        if (!socket) return;

        socket.emit('HOSPITAL_ONLINE', { hospitalId: HOSPITAL_ID });

        socket.on('INCOMING_PATIENT', (data) => {
            setIncoming((prev) => [data, ...prev]);
        });

        socket.on('TRIP_CONFIRMED', () => {
            setTripsToday((prev) => prev + 1);
        });

        return () => {
            socket.off('INCOMING_PATIENT');
            socket.off('TRIP_CONFIRMED');
        };
    }, [socket]);

    const updateBed = (type, delta) => {
        const newVal = Math.max(0, beds[type] + delta);
        setBeds((prev) => ({ ...prev, [type]: newVal }));
        setBumpKey(type);
        setTimeout(() => setBumpKey(null), 200);
        socket?.emit('BED_UPDATE', {
            hospitalId: HOSPITAL_ID,
            bedType: type,
            count: newVal,
        });
    };

    const acceptPatient = (tripId) => {
        socket?.emit('HOSPITAL_ACCEPT', {
            tripId,
            hospitalId: HOSPITAL_ID,
        });
        setTimeout(() => {
            setIncoming((prev) => prev.filter((p) => p.tripId !== tripId));
        }, 350);
    };

    const redirectPatient = (tripId) => {
        setTimeout(() => {
            setIncoming((prev) => prev.filter((p) => p.tripId !== tripId));
        }, 350);
    };

    const totalBeds = beds.general + beds.icu + beds.trauma;

    return (
        <View style={s.container}>
            <StatusBar barStyle="light-content" backgroundColor="#1A1B26" />

            {/* Header */}
            <View style={s.header}>
                <View>
                    <Text style={s.headerTitle}>Central Command</Text>
                    <Text style={s.headerSub}>Hospital Operations</Text>
                </View>
                <View style={[s.liveBadge, { borderColor: connected ? colors.green : colors.textSecondary }]}>
                    <View style={[s.liveDot, { backgroundColor: connected ? colors.green : colors.textSecondary }]} />
                    <Text style={[s.liveText, { color: connected ? colors.green : colors.textSecondary }]}>
                        {connected ? 'Live' : 'Offline'}
                    </Text>
                </View>
            </View>

            <ScrollView style={s.content} showsVerticalScrollIndicator={false}>
                <Animated.View style={{ opacity: fadeAnim }}>
                    {/* Stats Row */}
                    <View style={s.statsRow}>
                        <StatCard label="AVAILABLE BEDS" value={totalBeds} color={colors.green} />
                        <StatCard label="INCOMING" value={String(incoming.length).padStart(2, '0')} color={colors.red} />
                        <StatCard label="TRIPS TODAY" value={tripsToday} color={colors.saffron} />
                    </View>

                    {/* Bed Management */}
                    <View style={s.section}>
                        <Text style={s.sectionTitle}>Bed Management</Text>

                        {[
                            { key: 'general', label: 'General Ward', max: 30 },
                            { key: 'icu', label: 'ICU / CCU', max: 20 },
                            { key: 'trauma', label: 'Trauma Center', max: 10 },
                        ].map(({ key, label, max }) => (
                            <View key={key} style={s.bedRow}>
                                <View style={s.bedRowTop}>
                                    <Text style={s.bedLabel}>{label}</Text>
                                    <View style={s.bedControls}>
                                        <TouchableOpacity
                                            style={s.bedBtn}
                                            onPress={() => updateBed(key, -1)}
                                        >
                                            <Text style={s.bedBtnText}>−</Text>
                                        </TouchableOpacity>
                                        <Text style={[
                                            s.bedCount,
                                            bumpKey === key && s.bedCountBump,
                                        ]}>
                                            {beds[key]}
                                        </Text>
                                        <TouchableOpacity
                                            style={s.bedBtn}
                                            onPress={() => updateBed(key, 1)}
                                        >
                                            <Text style={s.bedBtnText}>+</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                                <BedBar value={beds[key]} max={max} />
                            </View>
                        ))}
                    </View>

                    {/* Active Queue */}
                    <View style={s.section}>
                        <View style={s.queueHeader}>
                            <Text style={s.sectionTitle}>Active Queue</Text>
                            {incoming.length > 0 && (
                                <View style={s.incomingBadge}>
                                    <Text style={s.incomingBadgeText}>{incoming.length} INCOMING</Text>
                                </View>
                            )}
                        </View>

                        {incoming.length === 0 && (
                            <View style={s.emptyQueue}>
                                <Text style={s.emptyQueueText}>No incoming patients right now</Text>
                            </View>
                        )}

                        {incoming.map((p, i) => {
                            const isUrgent = p.eta <= 5;
                            return (
                                <View
                                    key={p.tripId || i}
                                    style={[
                                        s.patientCard,
                                        isUrgent && s.patientCardUrgent,
                                    ]}
                                >
                                    <View style={s.patientInfo}>
                                        <View style={s.patientTop}>
                                            <Text style={[s.etaText, { color: isUrgent ? colors.red : colors.blue }]}>
                                                ETA {p.eta} min
                                            </Text>
                                            <View style={[
                                                s.statusBadge,
                                                { backgroundColor: isUrgent ? 'rgba(239,68,68,0.15)' : 'rgba(59,130,246,0.15)' },
                                            ]}>
                                                <Text style={[
                                                    s.statusText,
                                                    { color: isUrgent ? colors.red : colors.blue },
                                                ]}>
                                                    {isUrgent ? 'URGENT' : 'ROUTINE'}
                                                </Text>
                                            </View>
                                        </View>
                                        <Text style={s.patientName}>
                                            Case #{p.tripId?.slice(-6).toUpperCase() || 'MR-0000'}
                                        </Text>
                                        <Text style={s.patientMeta}>
                                            Driver: {p.driver?.driverId || 'Unassigned'}
                                        </Text>
                                    </View>

                                    <View style={s.patientActions}>
                                        <TouchableOpacity
                                            style={s.acceptBtn}
                                            onPress={() => acceptPatient(p.tripId)}
                                        >
                                            <Text style={s.acceptBtnText}>Accept</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={s.redirectBtn}
                                            onPress={() => redirectPatient(p.tripId)}
                                        >
                                            <Text style={s.redirectBtnText}>Redirect</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            );
                        })}
                    </View>
                </Animated.View>
            </ScrollView>
        </View>
    );
}

const s = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#1A1B26',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 50,
        paddingBottom: 14,
        backgroundColor: '#141520',
        borderBottomWidth: 0.5,
        borderBottomColor: '#3A3D52',
    },
    headerTitle: {
        color: '#F1FAEE',
        fontSize: 18,
        fontWeight: '700',
    },
    headerSub: {
        color: '#8D99AE',
        fontSize: 12,
        marginTop: 2,
    },
    liveBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 999,
        borderWidth: 0.5,
        backgroundColor: '#2B2D42',
    },
    liveDot: {
        width: 7,
        height: 7,
        borderRadius: 4,
    },
    liveText: {
        fontSize: 11,
        fontWeight: '700',
    },
    content: {
        flex: 1,
        padding: 16,
    },
    statsRow: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 16,
    },
    statCard: {
        flex: 1,
        backgroundColor: '#2B2D42',
        borderRadius: 12,
        borderWidth: 0.5,
        borderColor: '#3A3D52',
        padding: 14,
        minHeight: 90,
        justifyContent: 'space-between',
    },
    statLabel: {
        color: '#8D99AE',
        fontSize: 9,
        fontWeight: '700',
        letterSpacing: 0.5,
    },
    statNum: {
        fontSize: 32,
        fontWeight: '800',
    },
    section: {
        backgroundColor: '#2B2D42',
        borderRadius: 12,
        borderWidth: 0.5,
        borderColor: '#3A3D52',
        padding: 16,
        marginBottom: 16,
    },
    sectionTitle: {
        color: '#F1FAEE',
        fontSize: 15,
        fontWeight: '600',
        marginBottom: 14,
    },
    bedRow: {
        marginBottom: 18,
    },
    bedRowTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 8,
    },
    bedLabel: {
        color: '#8D99AE',
        fontSize: 13,
        fontWeight: '600',
    },
    bedControls: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    bedBtn: {
        width: 30,
        height: 30,
        borderRadius: 6,
        backgroundColor: '#1A1B26',
        borderWidth: 0.5,
        borderColor: '#3A3D52',
        alignItems: 'center',
        justifyContent: 'center',
    },
    bedBtnText: {
        color: '#F1FAEE',
        fontSize: 16,
        fontWeight: '600',
    },
    bedCount: {
        color: '#F1FAEE',
        fontSize: 20,
        fontWeight: '700',
        width: 32,
        textAlign: 'center',
    },
    bedCountBump: {
        color: '#E63946',
        transform: [{ scale: 1.3 }],
    },
    bedBarWrap: {
        height: 6,
        backgroundColor: '#3A3D52',
        borderRadius: 3,
        overflow: 'hidden',
    },
    bedBar: {
        height: '100%',
        borderRadius: 3,
    },
    queueHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginBottom: 14,
    },
    incomingBadge: {
        backgroundColor: '#E63946',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 999,
    },
    incomingBadgeText: {
        color: '#FFFFFF',
        fontSize: 10,
        fontWeight: '700',
    },
    emptyQueue: {
        paddingVertical: 32,
        alignItems: 'center',
    },
    emptyQueueText: {
        color: '#8D99AE',
        fontSize: 13,
    },
    patientCard: {
        backgroundColor: '#1A1B26',
        borderRadius: 10,
        borderWidth: 0.5,
        borderColor: '#3A3D52',
        padding: 14,
        marginBottom: 10,
    },
    patientCardUrgent: {
        borderLeftWidth: 3,
        borderLeftColor: '#E63946',
        backgroundColor: 'rgba(230,57,70,0.15)',
    },
    patientInfo: {
        marginBottom: 12,
    },
    patientTop: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 6,
    },
    etaText: {
        fontSize: 13,
        fontWeight: '700',
    },
    statusBadge: {
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: 4,
    },
    statusText: {
        fontSize: 10,
        fontWeight: '700',
    },
    patientName: {
        color: '#F1FAEE',
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 3,
    },
    patientMeta: {
        color: '#8D99AE',
        fontSize: 12,
    },
    patientActions: {
        flexDirection: 'row',
        gap: 8,
    },
    acceptBtn: {
        flex: 1,
        paddingVertical: 10,
        backgroundColor: '#2ECC71',
        borderRadius: 8,
        alignItems: 'center',
    },
    acceptBtnText: {
        color: '#FFFFFF',
        fontSize: 13,
        fontWeight: '700',
    },
    redirectBtn: {
        flex: 1,
        paddingVertical: 10,
        backgroundColor: '#2B2D42',
        borderRadius: 8,
        borderWidth: 0.5,
        borderColor: '#3A3D52',
        alignItems: 'center',
    },
    redirectBtnText: {
        color: '#FFFFFF',
        fontSize: 13,
        fontWeight: '700',
    },
});