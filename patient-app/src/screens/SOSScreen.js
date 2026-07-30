import React, { useState, useEffect, useRef } from 'react';
import {
    View, Text, TouchableOpacity, FlatList,
    StyleSheet, Alert, Animated, Easing
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import { io } from 'socket.io-client';

const SERVER = 'http://YOUR_PC_IP:5000';
const PATIENT_ID = 'patient_demo_001';

const colors = {
    bgPrimary: '#0F172A',
    bgSecondary: '#1E293B',
    bgTertiary: '#334155',
    saffron: '#FF6B35',
    green: '#10B981',
    greenFaint: '#0D2E22',
    blue: '#3B82F6',
    red: '#EF4444',
    textPrimary: '#FFFFFF',
    textSecondary: '#94A3B8',
    border: '#334155',
};

function HospitalCard({ item, index, getBadgeColor }) {
    const itemAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.spring(itemAnim, {
            toValue: 1,
            delay: index * 120,
            tension: 70,
            friction: 10,
            useNativeDriver: true,
        }).start();
    }, []);

    return (
        <Animated.View
            style={{
                opacity: itemAnim,
                transform: [
                    {
                        translateY: itemAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [20, 0],
                        }),
                    },
                ],
            }}
        >
            <View
                style={[
                    s.hospitalCard,
                    index === 0 && { borderLeftColor: colors.saffron, borderLeftWidth: 3 },
                ]}
            >
                <View style={s.hospitalLeft}>
                    <Text style={s.hospitalName}>{item.name}</Text>
                    <Text style={s.hospitalMeta}>{item.beds.total} beds available</Text>
                </View>
                <View
                    style={[
                        s.etaBadge,
                        { backgroundColor: getBadgeColor(index) + '22', borderColor: getBadgeColor(index) },
                    ]}
                >
                    <Text style={[s.etaText, { color: getBadgeColor(index) }]}>{item.eta} min</Text>
                </View>
            </View>
        </Animated.View>
    );
}

export default function SOSScreen() {
    const [location, setLocation] = useState(null);
    const [status, setStatus] = useState('idle');
    const [hospitals, setHospitals] = useState([]);
    const [driverPos, setDriverPos] = useState(null);
    const [tripId, setTripId] = useState(null);
    const [etaText, setEtaText] = useState('');
    const socketRef = useRef(null);

    const pulseAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(50)).current;
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const btnScaleAnim = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 600,
                useNativeDriver: true,
            }),
            Animated.spring(slideAnim, {
                toValue: 0,
                tension: 80,
                friction: 10,
                useNativeDriver: true,
            }),
        ]).start();

        Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, {
                    toValue: 1,
                    duration: 800,
                    easing: Easing.ease,
                    useNativeDriver: true,
                }),
                Animated.timing(pulseAnim, {
                    toValue: 0,
                    duration: 800,
                    easing: Easing.ease,
                    useNativeDriver: true,
                }),
            ])
        ).start();
    }, []);

    useEffect(() => {
        (async () => {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission needed', 'Location permission is required');
                return;
            }
            const loc = await Location.getCurrentPositionAsync({});
            setLocation(loc.coords);
        })();

        socketRef.current = io(SERVER);

        socketRef.current.on('DISPATCH_RESULT', (data) => {
            setHospitals(data.hospitals);
            setTripId(data.tripId);
            setStatus('dispatched');
            if (data.selectedHospital) {
                setEtaText(`${data.selectedHospital.eta} min ETA`);
            }
        });

        socketRef.current.on('LOCATION_UPDATE', (data) => {
            setDriverPos({ latitude: data.lat, longitude: data.lng });
        });

        socketRef.current.on('SOS_ERROR', (data) => {
            Alert.alert('No help available', data.msg);
            setStatus('idle');
        });

        return () => socketRef.current?.disconnect();
    }, []);

    const handleSOSPress = () => {
        Animated.sequence([
            Animated.timing(btnScaleAnim, {
                toValue: 0.93,
                duration: 100,
                useNativeDriver: true,
            }),
            Animated.spring(btnScaleAnim, {
                toValue: 1,
                tension: 200,
                friction: 8,
                useNativeDriver: true,
            }),
        ]).start();
        triggerSOS();
    };

    const triggerSOS = () => {
        if (!location) {
            Alert.alert('Getting your location...');
            return;
        }
        setStatus('searching');
        socketRef.current.emit('SOS_TRIGGER', {
            patientId: PATIENT_ID,
            lat: location.latitude,
            lng: location.longitude,
        });
    };

    const getBadgeColor = (index) => {
        if (index === 0) return colors.green;
        if (index === 1) return colors.saffron;
        return colors.red;
    };

    const btnShadowScale = pulseAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 1.08],
    });

    const renderSOSButton = () => {
        if (status === 'idle') {
            return (
                <Animated.View style={{ transform: [{ scale: btnScaleAnim }] }}>
                    <TouchableOpacity
                        style={[s.sosBtn, { backgroundColor: colors.saffron }]}
                        onPress={handleSOSPress}
                        activeOpacity={1}
                    >
                        <Animated.View
                            style={{
                                position: 'absolute',
                                top: 0, left: 0, right: 0, bottom: 0,
                                borderRadius: 14,
                                backgroundColor: colors.saffron,
                                transform: [{ scale: btnShadowScale }],
                                opacity: 0.4,
                            }}
                        />
                        <Text style={s.sosBtnText}>TAP FOR EMERGENCY</Text>
                    </TouchableOpacity>
                </Animated.View>
            );
        }

        if (status === 'searching') {
            return (
                <Animated.View
                    style={[
                        s.sosBtn,
                        s.sosBtnSearching,
                        { opacity: pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
                    ]}
                >
                    <Text style={s.sosBtnText}>Finding nearest ambulance...</Text>
                </Animated.View>
            );
        }

        return (
            <View style={[s.sosBtn, s.sosBtnDispatched]}>
                <Text style={s.sosBtnText}>🚑 Ambulance Dispatched</Text>
            </View>
        );
    };

    return (
        <View style={s.container}>
            <MapView
                style={s.map}
                initialRegion={{
                    latitude: location?.latitude || 22.7196,
                    longitude: location?.longitude || 75.8577,
                    latitudeDelta: 0.05,
                    longitudeDelta: 0.05,
                }}
                customMapStyle={darkMapStyle}
            >
                {location && (
                    <Marker
                        coordinate={{ latitude: location.latitude, longitude: location.longitude }}
                        title="You"
                        pinColor={colors.red}
                    />
                )}
                {driverPos && <Marker coordinate={driverPos} title="Ambulance" pinColor={colors.blue} />}
                {hospitals[0] && (
                    <Marker
                        coordinate={{
                            latitude: hospitals[0].coordinates[1],
                            longitude: hospitals[0].coordinates[0],
                        }}
                        title={hospitals[0].name}
                        pinColor={colors.green}
                    />
                )}
            </MapView>

            <Animated.View
                style={[
                    s.sheet,
                    {
                        opacity: fadeAnim,
                        transform: [{ translateY: slideAnim }],
                    },
                ]}
            >
                <View style={s.dragHandle} />

                {status === 'dispatched' && (
                    <View style={s.statusPill}>
                        <View style={s.liveDot} />
                        <Text style={s.statusPillText}>Ambulance dispatched • {etaText}</Text>
                    </View>
                )}

                {status !== 'idle' && hospitals.length > 0 && (
                    <>
                        <Text style={s.sheetTitle}>Nearest hospitals</Text>
                        <Text style={s.sheetSub}>Ranked by beds × ETA score</Text>
                        <FlatList
                            data={hospitals}
                            keyExtractor={(item) => item._id.toString()}
                            renderItem={({ item, index }) => (
                                <HospitalCard item={item} index={index} getBadgeColor={getBadgeColor} />
                            )}
                            style={s.hospitalList}
                            scrollEnabled={false}
                        />
                    </>
                )}

                {status === 'idle' && (
                    <Text style={s.idleText}>Press the button below in case of emergency</Text>
                )}

                {renderSOSButton()}
            </Animated.View>
        </View>
    );
}

const darkMapStyle = [
    { elementType: 'geometry', stylers: [{ color: '#0f172a' }] },
    { elementType: 'labels.text.fill', stylers: [{ color: '#94a3b8' }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: '#0f172a' }] },
    { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#1e293b' }] },
    { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0369a1' }] },
];

const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0F172A' },
    map: { flex: 1 },
    sheet: {
        backgroundColor: '#1E293B',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 16,
        paddingBottom: 32,
        borderTopWidth: 0.5,
        borderColor: '#334155',
    },
    dragHandle: {
        width: 48,
        height: 4,
        backgroundColor: '#334155',
        borderRadius: 2,
        alignSelf: 'center',
        marginBottom: 12,
    },
    statusPill: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'center',
        backgroundColor: '#0D2E22',
        borderRadius: 999,
        paddingHorizontal: 14,
        paddingVertical: 6,
        marginBottom: 12,
        gap: 8,
    },
    liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#10B981' },
    statusPillText: { color: '#10B981', fontSize: 12, fontWeight: '500' },
    sheetTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '500', marginBottom: 2 },
    sheetSub: { color: '#94A3B8', fontSize: 11, marginBottom: 10 },
    hospitalList: { marginBottom: 12 },
    hospitalCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#0F172A',
        borderRadius: 10,
        borderWidth: 0.5,
        borderColor: '#334155',
        padding: 10,
        marginBottom: 8,
    },
    hospitalLeft: { flex: 1 },
    hospitalName: { color: '#FFFFFF', fontSize: 13, fontWeight: '500' },
    hospitalMeta: { color: '#94A3B8', fontSize: 11, marginTop: 2 },
    etaBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 0.5, marginLeft: 8 },
    etaText: { fontSize: 11, fontWeight: '500' },
    idleText: { color: '#94A3B8', fontSize: 13, textAlign: 'center', marginVertical: 12 },
    sosBtn: { backgroundColor: '#FF6B35', padding: 16, borderRadius: 14, alignItems: 'center', marginTop: 4 },
    sosBtnSearching: { backgroundColor: '#FF6B35' },
    sosBtnDispatched: { backgroundColor: '#3B82F6' },
    sosBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', letterSpacing: 0.5 },
});