import React, { useState, useEffect, useRef } from 'react';
import {
    View, Text, TouchableOpacity,
    StyleSheet, Alert, Animated, Easing,
    StatusBar, Dimensions, ScrollView
} from 'react-native';
import { WebView } from 'react-native-webview';
import * as Location from 'expo-location';
import { io } from 'socket.io-client';

const { width, height } = Dimensions.get('window');
const SERVER = 'http://YOUR_PC_IP:5000';
const DRIVER_ID = 'driver_demo_001';

// ─── Leaflet HTML map (dark theme, works in Expo Go) ─────────────────────────
function buildMapHTML({ lat, lng, patientLat, patientLng, hospital }) {
    const markers = [];
    if (lat && lng) {
        markers.push(`
            var driverIcon = L.divIcon({
                html: '<div style="font-size:26px;line-height:1;">🚑</div>',
                className: '', iconAnchor: [14, 14]
            });
            var driverMarker = L.marker([${lat}, ${lng}], { icon: driverIcon })
                .addTo(map).bindPopup('You (Ambulance)');
        `);
    }
    if (patientLat && patientLng) {
        markers.push(`
            var patientIcon = L.divIcon({
                html: '<div style="font-size:24px;line-height:1;">🆘</div>',
                className: '', iconAnchor: [12, 12]
            });
            L.marker([${patientLat}, ${patientLng}], { icon: patientIcon })
                .addTo(map).bindPopup('Patient');
            L.polyline([[${lat},${lng}],[${patientLat},${patientLng}]], {
                color:'#FF6B35', weight:5, dashArray:'8,6'
            }).addTo(map);
        `);
    }
    if (hospital?.lat && hospital?.lng) {
        markers.push(`
            var hospIcon = L.divIcon({
                html: '<div style="font-size:24px;line-height:1;">🏥</div>',
                className: '', iconAnchor: [12, 12]
            });
            L.marker([${hospital.lat}, ${hospital.lng}], { icon: hospIcon })
                .addTo(map).bindPopup('${hospital.name || 'Hospital'}');
        `);
    }

    return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  html,body,#map { width:100%; height:100%; background:#0d1b2a; }
  .leaflet-tile-pane { filter: brightness(0.85) saturate(0.7) hue-rotate(180deg); }
</style>
</head>
<body>
<div id="map"></div>
<script>
  var map = L.map('map', {
    center: [${lat || 22.7196}, ${lng || 75.8577}],
    zoom: ${(patientLat && patientLng) ? 14 : 13},
    zoomControl: false,
    attributionControl: false
  });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
  ${markers.join('\n')}

  // Listen for location updates from React Native
  document.addEventListener('message', function(e) {
    try {
      var d = JSON.parse(e.data);
      if (d.type === 'UPDATE_LOCATION') {
        if (typeof driverMarker !== 'undefined') {
          driverMarker.setLatLng([d.lat, d.lng]);
          map.setView([d.lat, d.lng], map.getZoom());
        }
      }
    } catch(err) {}
  });
  window.addEventListener('message', function(e) {
    try {
      var d = JSON.parse(e.data);
      if (d.type === 'UPDATE_LOCATION') {
        if (typeof driverMarker !== 'undefined') {
          driverMarker.setLatLng([d.lat, d.lng]);
          map.setView([d.lat, d.lng], map.getZoom());
        }
      }
    } catch(err) {}
  });
</script>
</body>
</html>`;
}

// ─── Pulsing dot component ────────────────────────────────────────────────────
function PulsingDot({ color = '#10B981', size = 10 }) {
    const pulse1 = useRef(new Animated.Value(1)).current;
    const pulse2 = useRef(new Animated.Value(1)).current;
    const op1 = useRef(new Animated.Value(0.6)).current;
    const op2 = useRef(new Animated.Value(0.4)).current;

    useEffect(() => {
        const loop = Animated.loop(
            Animated.parallel([
                Animated.sequence([
                    Animated.timing(pulse1, { toValue: 2.2, duration: 1200, useNativeDriver: true }),
                    Animated.timing(pulse1, { toValue: 1, duration: 0, useNativeDriver: true }),
                ]),
                Animated.sequence([
                    Animated.timing(op1, { toValue: 0, duration: 1200, useNativeDriver: true }),
                    Animated.timing(op1, { toValue: 0.6, duration: 0, useNativeDriver: true }),
                ]),
                Animated.sequence([
                    Animated.delay(400),
                    Animated.timing(pulse2, { toValue: 2.8, duration: 1200, useNativeDriver: true }),
                    Animated.timing(pulse2, { toValue: 1, duration: 0, useNativeDriver: true }),
                ]),
                Animated.sequence([
                    Animated.delay(400),
                    Animated.timing(op2, { toValue: 0, duration: 1200, useNativeDriver: true }),
                    Animated.timing(op2, { toValue: 0.4, duration: 0, useNativeDriver: true }),
                ]),
            ])
        );
        loop.start();
        return () => loop.stop();
    }, []);

    return (
        <View style={{ width: size * 3, height: size * 3, alignItems: 'center', justifyContent: 'center' }}>
            <Animated.View style={{
                position: 'absolute',
                width: size, height: size, borderRadius: size / 2,
                backgroundColor: color, opacity: op1,
                transform: [{ scale: pulse1 }],
            }} />
            <Animated.View style={{
                position: 'absolute',
                width: size, height: size, borderRadius: size / 2,
                backgroundColor: color, opacity: op2,
                transform: [{ scale: pulse2 }],
            }} />
            <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
        </View>
    );
}

// ─── Stat chip ────────────────────────────────────────────────────────────────
function StatChip({ icon, value, label, accent }) {
    return (
        <View style={s.statChip}>
            <Text style={s.statIcon}>{icon}</Text>
            <Text style={[s.statValue, { color: accent || '#FFFFFF' }]}>{value}</Text>
            <Text style={s.statLabel}>{label}</Text>
        </View>
    );
}

// ─── Main screen ──────────────────────────────────────────────────────────────
export default function DriverScreen() {
    const [location, setLocation] = useState(null);
    const [tripRequest, setTripRequest] = useState(null);
    const [tripActive, setTripActive] = useState(false);
    const [activeTripId, setActiveTripId] = useState(null);
    const [arrived, setArrived] = useState(false);
    const [isOnline, setIsOnline] = useState(true);
    const [mapKey, setMapKey] = useState(0); // force WebView reload when trip starts
    const socketRef = useRef(null);
    const intervalRef = useRef(null);
    const webViewRef = useRef(null);

    const slideUp = useRef(new Animated.Value(80)).current;
    const fadeIn = useRef(new Animated.Value(0)).current;
    const bannerSlide = useRef(new Animated.Value(-80)).current;
    const arriveScale = useRef(new Animated.Value(1)).current;
    const headerFade = useRef(new Animated.Value(0)).current;
    const onlineToggleScale = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        Animated.timing(headerFade, {
            toValue: 1, duration: 600, useNativeDriver: true,
        }).start();

        (async () => {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission Denied', 'Location access is required for navigation.');
                return;
            }
            const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
            setLocation(loc.coords);
        })();

        socketRef.current = io(SERVER, { transports: ['websocket'] });

        socketRef.current.on('connect', () => {
            socketRef.current.emit('DRIVER_ONLINE', { driverId: DRIVER_ID });
        });

        socketRef.current.on('TRIP_REQUEST', (data) => {
            Alert.alert(
                '🚨 Emergency Request',
                `Patient needs immediate help → ${data.hospital?.name || 'Nearest Hospital'}`,
                [
                    { text: '✓ Accept', onPress: () => acceptTrip(data) },
                    { text: 'Decline', style: 'cancel' },
                ]
            );
        });

        return () => {
            socketRef.current?.disconnect();
            clearInterval(intervalRef.current);
        };
    }, []);

    useEffect(() => {
        if (!tripActive) return;

        // Reload map with trip markers
        setMapKey(k => k + 1);

        Animated.parallel([
            Animated.timing(bannerSlide, {
                toValue: 0, duration: 450,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }),
            Animated.spring(slideUp, {
                toValue: 0, tension: 55, friction: 9, delay: 150,
                useNativeDriver: true,
            }),
            Animated.timing(fadeIn, {
                toValue: 1, duration: 500, delay: 150,
                useNativeDriver: true,
            }),
        ]).start();

        intervalRef.current = setInterval(async () => {
            const loc = await Location.getCurrentPositionAsync({});
            setLocation(loc.coords);

            // Send live location update to WebView
            if (webViewRef.current) {
                webViewRef.current.postMessage(JSON.stringify({
                    type: 'UPDATE_LOCATION',
                    lat: loc.coords.latitude,
                    lng: loc.coords.longitude,
                }));
            }

            socketRef.current?.emit('DRIVER_LOCATION', {
                driverId: DRIVER_ID,
                lat: loc.coords.latitude,
                lng: loc.coords.longitude,
                tripId: activeTripId,
            });
        }, 5000);

        return () => clearInterval(intervalRef.current);
    }, [tripActive, activeTripId]);

    const acceptTrip = (data) => {
        setTripActive(true);
        setActiveTripId(data.tripId);
        setTripRequest(data);
    };

    const markArrived = () => {
        socketRef.current?.emit('PICKUP_CONFIRMED', { tripId: activeTripId });
        setArrived(true);
        Alert.alert('✅ Patient Picked Up', 'Now navigate safely to the hospital.');
    };

    const handleArrive = () => {
        Animated.sequence([
            Animated.timing(arriveScale, { toValue: 0.92, duration: 80, useNativeDriver: true }),
            Animated.spring(arriveScale, { toValue: 1, tension: 300, friction: 8, useNativeDriver: true }),
        ]).start(() => markArrived());
    };

    const toggleOnline = () => {
        Animated.sequence([
            Animated.timing(onlineToggleScale, { toValue: 0.9, duration: 80, useNativeDriver: true }),
            Animated.spring(onlineToggleScale, { toValue: 1, tension: 300, friction: 8, useNativeDriver: true }),
        ]).start();
        setIsOnline(v => !v);
    };

    const mapHTML = buildMapHTML({
        lat: location?.latitude,
        lng: location?.longitude,
        patientLat: tripRequest?.patientLat,
        patientLng: tripRequest?.patientLng,
        hospital: tripRequest?.hospital,
    });

    return (
        <View style={s.container}>
            <StatusBar barStyle="light-content" backgroundColor="#0A0F1E" />

            {/* ── Nav Banner (shown during trip) ── */}
            <Animated.View style={[s.navBanner, { transform: [{ translateY: bannerSlide }] }]}>
                <View style={s.navBannerInner}>
                    <View style={s.navArrowBox}>
                        <Text style={s.navArrowIcon}>↱</Text>
                    </View>
                    <View style={s.navTextCol}>
                        <Text style={s.navInstruction}>
                            {tripActive ? 'In 200m, Turn Right' : 'Locating GPS…'}
                        </Text>
                        <Text style={s.navStreet}>{tripActive ? 'MG Road → City Hospital' : 'Acquiring signal'}</Text>
                    </View>
                    {tripActive && (
                        <View style={s.navEtaBox}>
                            <Text style={s.navEtaTime}>4</Text>
                            <Text style={s.navEtaUnit}>min</Text>
                            <Text style={s.navEtaDist}>1.2 km</Text>
                        </View>
                    )}
                </View>
            </Animated.View>

            {/* ── Floating header (idle) ── */}
            {!tripActive && (
                <Animated.View style={[s.floatingHeader, { opacity: headerFade }]}>
                    <View style={s.driverChip}>
                        <View style={s.driverAvatar}>
                            <Text style={s.driverAvatarText}>RK</Text>
                        </View>
                        <View>
                            <Text style={s.driverName}>Raj Kumar</Text>
                            <Text style={s.driverVehicle}>MH12 AB 4567 · Ambulance</Text>
                        </View>
                    </View>
                    <Animated.View style={{ transform: [{ scale: onlineToggleScale }] }}>
                        <TouchableOpacity
                            style={[s.onlineToggle, !isOnline && s.offlineToggle]}
                            onPress={toggleOnline}
                            activeOpacity={0.85}
                        >
                            <View style={[s.toggleDot, !isOnline && s.toggleDotOff]} />
                            <Text style={[s.toggleText, !isOnline && s.toggleTextOff]}>
                                {isOnline ? 'Online' : 'Offline'}
                            </Text>
                        </TouchableOpacity>
                    </Animated.View>
                </Animated.View>
            )}

            {/* ── Leaflet WebView Map ── */}
            <WebView
                key={mapKey}
                ref={webViewRef}
                style={s.map}
                source={{ html: mapHTML }}
                originWhitelist={['*']}
                javaScriptEnabled={true}
                domStorageEnabled={true}
                startInLoadingState={true}
                renderLoading={() => (
                    <View style={s.mapLoading}>
                        <Text style={s.mapLoadingText}>📍 Loading map…</Text>
                    </View>
                )}
            />

            {/* ── Bottom Sheet Panel ── */}
            <Animated.View
                style={[
                    s.panel,
                    {
                        opacity: tripActive ? fadeIn : 1,
                        transform: [{ translateY: tripActive ? slideUp : 0 }],
                    },
                ]}
            >
                <View style={s.dragHandle} />

                {!tripActive ? (
                    /* ── IDLE STATE ── */
                    <View>
                        {/* Status row */}
                        <View style={s.idleStatusRow}>
                            <PulsingDot color={isOnline ? '#10B981' : '#64748B'} size={9} />
                            <Text style={[s.idleStatusText, !isOnline && { color: '#64748B' }]}>
                                {isOnline ? 'Waiting for emergency requests…' : 'You are offline'}
                            </Text>
                        </View>

                        {/* Stats row */}
                        <View style={s.statsRow}>
                            <StatChip icon="🚀" value="7" label="Trips Today" accent="#FF6B35" />
                            <View style={s.statsDivider} />
                            <StatChip icon="⭐" value="4.9" label="Rating" accent="#FBBF24" />
                            <View style={s.statsDivider} />
                            <StatChip icon="⏱" value="6h 20m" label="Online" accent="#3B82F6" />
                            <View style={s.statsDivider} />
                            <StatChip icon="💰" value="₹842" label="Earned" accent="#10B981" />
                        </View>

                        {/* Recent activity card */}
                        <View style={s.recentCard}>
                            <Text style={s.recentTitle}>Last Trip</Text>
                            <View style={s.recentRow}>
                                <View style={s.recentDot} />
                                <Text style={s.recentText}>Rajendra Nagar → Apollo Hospital</Text>
                            </View>
                            <View style={s.recentRow}>
                                <View style={[s.recentDot, { backgroundColor: '#10B981' }]} />
                                <Text style={s.recentText}>Completed · 12 min ago · ₹128</Text>
                            </View>
                        </View>
                    </View>
                ) : (
                    /* ── ACTIVE TRIP STATE ── */
                    <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
                        {/* Patient card */}
                        <View style={s.patientCard}>
                            <View style={s.patientAvatarWrap}>
                                <Text style={s.patientAvatarText}>JS</Text>
                            </View>
                            <View style={s.patientCardInfo}>
                                <Text style={s.patientCardName}>John Smith</Text>
                                <Text style={s.patientCardCoords}>
                                    {tripRequest?.patientLat?.toFixed(4)}°N, {tripRequest?.patientLng?.toFixed(4)}°E
                                </Text>
                            </View>
                            <View style={s.criticalBadge}>
                                <View style={s.criticalDot} />
                                <Text style={s.criticalText}>CRITICAL</Text>
                            </View>
                        </View>

                        {/* Vitals row */}
                        <View style={s.vitalsRow}>
                            <View style={s.vitalChip}>
                                <Text style={s.vitalIcon}>❤️</Text>
                                <Text style={s.vitalVal}>118 bpm</Text>
                            </View>
                            <View style={s.vitalChip}>
                                <Text style={s.vitalIcon}>🩸</Text>
                                <Text style={s.vitalVal}>90/60</Text>
                            </View>
                            <View style={s.vitalChip}>
                                <Text style={s.vitalIcon}>🌡️</Text>
                                <Text style={s.vitalVal}>38.4°C</Text>
                            </View>
                        </View>

                        <View style={s.divider} />

                        {/* Hospital row */}
                        <View style={s.hospitalRow}>
                            <View style={s.hospitalIconBox}>
                                <Text style={{ fontSize: 22 }}>🏥</Text>
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={s.hospitalName}>
                                    {tripRequest?.hospital?.name || 'City General Hospital'}
                                </Text>
                                <Text style={s.hospitalSub}>
                                    {tripRequest?.hospital?.beds?.total || 12} beds available · ICU ready
                                </Text>
                            </View>
                            <View style={s.etaBadge}>
                                <Text style={s.etaTime}>~4</Text>
                                <Text style={s.etaUnit}>min</Text>
                            </View>
                        </View>

                        <View style={s.divider} />

                        {/* Turn-by-turn steps */}
                        <Text style={s.sectionTitle}>Directions</Text>
                        {[
                            { icon: '↱', step: 'Turn right on MG Road', dist: '200m' },
                            { icon: '↑', step: 'Continue straight on Link Rd', dist: '800m' },
                            { icon: '📍', step: 'Arrive at patient location', dist: '~4 min' },
                        ].map((item, i) => (
                            <View key={i} style={[s.stepRow, i === 0 && s.stepRowActive]}>
                                <View style={[s.stepIconBox, i === 0 && s.stepIconBoxActive]}>
                                    <Text style={s.stepIcon}>{item.icon}</Text>
                                </View>
                                <Text style={[s.stepText, i === 0 && s.stepTextActive]} numberOfLines={1}>
                                    {item.step}
                                </Text>
                                <Text style={s.stepDist}>{item.dist}</Text>
                            </View>
                        ))}

                        {/* Action buttons */}
                        <View style={s.actionRow}>
                            <TouchableOpacity style={s.callBtn} activeOpacity={0.8}>
                                <Text style={s.callBtnIcon}>📞</Text>
                                <Text style={s.callBtnText}>Call</Text>
                            </TouchableOpacity>

                            <TouchableOpacity style={s.shareBtn} activeOpacity={0.8}>
                                <Text style={s.callBtnIcon}>📡</Text>
                                <Text style={s.callBtnText}>Share ETA</Text>
                            </TouchableOpacity>

                            <Animated.View style={{ transform: [{ scale: arriveScale }], flex: 2.5 }}>
                                <TouchableOpacity
                                    style={[s.arriveBtn, arrived && s.arriveBtnDone]}
                                    onPress={handleArrive}
                                    disabled={arrived}
                                    activeOpacity={0.85}
                                >
                                    <Text style={s.arriveBtnText}>
                                        {arrived ? '✓ Arrived' : '📍 Mark Arrived'}
                                    </Text>
                                </TouchableOpacity>
                            </Animated.View>
                        </View>
                    </ScrollView>
                )}
            </Animated.View>
        </View>
    );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0A0F1E' },

    // ── Nav Banner ──
    navBanner: {
        position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20,
        backgroundColor: '#FF6B35',
        paddingTop: 44, paddingBottom: 14,
        shadowColor: '#FF6B35', shadowOpacity: 0.5, shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
        elevation: 12,
    },
    navBannerInner: {
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 16, gap: 12,
    },
    navArrowBox: {
        width: 42, height: 42, borderRadius: 21,
        backgroundColor: 'rgba(0,0,0,0.18)',
        alignItems: 'center', justifyContent: 'center',
    },
    navArrowIcon: { color: '#fff', fontSize: 22, fontWeight: '700' },
    navTextCol: { flex: 1 },
    navInstruction: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
    navStreet: { color: 'rgba(255,255,255,0.75)', fontSize: 11, marginTop: 2 },
    navEtaBox: { alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.18)', borderRadius: 10, padding: 8 },
    navEtaTime: { color: '#fff', fontSize: 22, fontWeight: '800', lineHeight: 24 },
    navEtaUnit: { color: 'rgba(255,255,255,0.75)', fontSize: 10 },
    navEtaDist: { color: '#FFD700', fontSize: 11, fontWeight: '600' },

    // ── Floating Header ──
    floatingHeader: {
        position: 'absolute', top: 44, left: 12, right: 12, zIndex: 10,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        backgroundColor: 'rgba(13,27,42,0.92)',
        borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10,
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
        shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 4 },
        elevation: 10,
    },
    driverChip: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    driverAvatar: {
        width: 38, height: 38, borderRadius: 19,
        backgroundColor: '#FF6B35', alignItems: 'center', justifyContent: 'center',
    },
    driverAvatarText: { color: '#fff', fontWeight: '700', fontSize: 14 },
    driverName: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
    driverVehicle: { color: '#94A3B8', fontSize: 10, marginTop: 1 },
    onlineToggle: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: '#10B98122', paddingHorizontal: 12, paddingVertical: 6,
        borderRadius: 20, borderWidth: 1, borderColor: '#10B981',
    },
    offlineToggle: { backgroundColor: '#334155', borderColor: '#475569' },
    toggleDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#10B981' },
    toggleDotOff: { backgroundColor: '#64748B' },
    toggleText: { color: '#10B981', fontSize: 12, fontWeight: '600' },
    toggleTextOff: { color: '#64748B' },

    // ── Map ──
    map: { flex: 1 },
    mapLoading: {
        flex: 1, backgroundColor: '#0d1b2a',
        alignItems: 'center', justifyContent: 'center',
    },
    mapLoadingText: { color: '#94A3B8', fontSize: 14 },

    // ── Bottom Panel ──
    panel: {
        backgroundColor: '#0F1C2E',
        borderTopLeftRadius: 24, borderTopRightRadius: 24,
        paddingHorizontal: 18, paddingTop: 10, paddingBottom: 30,
        borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.06)',
        maxHeight: height * 0.52,
        shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 20, shadowOffset: { width: 0, height: -4 },
        elevation: 20,
    },
    dragHandle: {
        width: 40, height: 4, backgroundColor: '#1E3A5F',
        borderRadius: 2, alignSelf: 'center', marginBottom: 16,
    },

    // ── Idle State ──
    idleStatusRow: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        justifyContent: 'center', marginBottom: 18,
    },
    idleStatusText: { color: '#94A3B8', fontSize: 13, fontWeight: '500' },
    statsRow: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: '#0d1b2a', borderRadius: 16,
        paddingVertical: 14, paddingHorizontal: 8, marginBottom: 14,
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)',
    },
    statChip: { flex: 1, alignItems: 'center', gap: 3 },
    statsDivider: { width: 1, height: 36, backgroundColor: '#1E3A5F' },
    statIcon: { fontSize: 16 },
    statValue: { fontSize: 15, fontWeight: '700' },
    statLabel: { color: '#475569', fontSize: 9, textTransform: 'uppercase', letterSpacing: 0.5 },
    recentCard: {
        backgroundColor: '#0d1b2a', borderRadius: 14,
        padding: 14, gap: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)',
    },
    recentTitle: { color: '#64748B', fontSize: 10, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8 },
    recentRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    recentDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#FF6B35' },
    recentText: { color: '#94A3B8', fontSize: 12 },

    // ── Active Trip ──
    patientCard: {
        flexDirection: 'row', alignItems: 'center', gap: 12,
        backgroundColor: '#0d1b2a', borderRadius: 14, padding: 12,
        marginBottom: 12, borderWidth: 1, borderColor: 'rgba(239,68,68,0.2)',
    },
    patientAvatarWrap: {
        width: 44, height: 44, borderRadius: 22,
        backgroundColor: '#FF6B35', alignItems: 'center', justifyContent: 'center',
    },
    patientAvatarText: { color: '#fff', fontWeight: '700', fontSize: 15 },
    patientCardInfo: { flex: 1 },
    patientCardName: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
    patientCardCoords: { color: '#64748B', fontSize: 10, marginTop: 2 },
    criticalBadge: {
        flexDirection: 'row', alignItems: 'center', gap: 4,
        backgroundColor: 'rgba(239,68,68,0.15)',
        borderWidth: 1, borderColor: '#EF4444',
        paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8,
    },
    criticalDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#EF4444' },
    criticalText: { color: '#EF4444', fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },

    vitalsRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
    vitalChip: {
        flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5,
        backgroundColor: '#0d1b2a', borderRadius: 10, padding: 8,
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)',
    },
    vitalIcon: { fontSize: 14 },
    vitalVal: { color: '#FFFFFF', fontSize: 11, fontWeight: '600' },

    divider: { borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.05)', marginVertical: 12 },

    hospitalRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
    hospitalIconBox: {
        width: 44, height: 44, borderRadius: 12,
        backgroundColor: 'rgba(16,185,129,0.12)',
        alignItems: 'center', justifyContent: 'center',
        borderWidth: 1, borderColor: 'rgba(16,185,129,0.3)',
    },
    hospitalName: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
    hospitalSub: { color: '#64748B', fontSize: 11, marginTop: 2 },
    etaBadge: {
        backgroundColor: 'rgba(59,130,246,0.12)',
        borderRadius: 10, padding: 8, alignItems: 'center',
        borderWidth: 1, borderColor: 'rgba(59,130,246,0.3)',
    },
    etaTime: { color: '#3B82F6', fontSize: 18, fontWeight: '800', lineHeight: 20 },
    etaUnit: { color: '#64748B', fontSize: 9 },

    sectionTitle: {
        color: '#475569', fontSize: 10, fontWeight: '600',
        textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8,
    },
    stepRow: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        paddingVertical: 8, borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.04)',
    },
    stepRowActive: { backgroundColor: 'rgba(255,107,53,0.05)', borderRadius: 8, paddingHorizontal: 6 },
    stepIconBox: {
        width: 28, height: 28, borderRadius: 8,
        backgroundColor: '#1E3A5F', alignItems: 'center', justifyContent: 'center',
    },
    stepIconBoxActive: { backgroundColor: 'rgba(255,107,53,0.2)', borderWidth: 1, borderColor: '#FF6B35' },
    stepIcon: { fontSize: 13 },
    stepText: { flex: 1, color: '#94A3B8', fontSize: 12 },
    stepTextActive: { color: '#FFFFFF', fontWeight: '600' },
    stepDist: { color: '#FF6B35', fontSize: 11, fontWeight: '600' },

    actionRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
    callBtn: {
        flex: 1, height: 46, borderRadius: 12,
        backgroundColor: '#0d1b2a',
        borderWidth: 1, borderColor: '#3B82F6',
        alignItems: 'center', justifyContent: 'center', gap: 2,
    },
    shareBtn: {
        flex: 1, height: 46, borderRadius: 12,
        backgroundColor: '#0d1b2a',
        borderWidth: 1, borderColor: '#6366F1',
        alignItems: 'center', justifyContent: 'center', gap: 2,
    },
    callBtnIcon: { fontSize: 14 },
    callBtnText: { color: '#94A3B8', fontSize: 10, fontWeight: '600' },
    arriveBtn: {
        height: 46, borderRadius: 12,
        backgroundColor: '#10B981',
        alignItems: 'center', justifyContent: 'center',
        shadowColor: '#10B981', shadowOpacity: 0.5, shadowRadius: 10, shadowOffset: { width: 0, height: 4 },
        elevation: 8,
    },
    arriveBtnDone: { backgroundColor: '#1E3A5F', shadowOpacity: 0 },
    arriveBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});