import React, { useState, useEffect, useRef } from 'react';
import {
    View, Text, TouchableOpacity, FlatList,
    StyleSheet, Alert, Animated, Easing
} from 'react-native';
import { WebView } from 'react-native-webview';
import { io } from 'socket.io-client';
const SERVER = 'http://YOUR_PC_IP:5000';
import * as Location from 'expo-location';
const PATIENT_ID = 'patient_demo_001';
const colors = {
    bgPrimary: '#1A1B26',
    bgSecondary: '#2B2D42',
    bgTertiary: '#3A3D52',
    saffron: '#FFB703',
    green: '#2ECC71',
    greenFaint: '#0D3B24',
    blue: '#00B4D8',
    red: '#E63946',
    textPrimary: '#F1FAEE',
    textSecondary: '#8D99AE',
    border: '#3A3D52',
};

// ─── Leaflet HTML map (dark theme, works in Expo Go) ─────────────────────────
function buildMapHTML({ lat, lng, driverLat, driverLng, hospital }) {
    const markers = [];
    if (lat && lng) {
        markers.push(`
            var patientIcon = L.divIcon({
                html: '<div style="font-size:24px;line-height:1;">📍</div>',
                className: '', iconAnchor: [12, 24]
            });
            var patientMarker = L.marker([${lat}, ${lng}], { icon: patientIcon })
                .addTo(map).bindPopup('You');
        `);
    }
    if (driverLat && driverLng) {
        markers.push(`
            var driverIcon = L.divIcon({
                html: '<div style="font-size:24px;line-height:1;">🚑</div>',
                className: '', iconAnchor: [12, 12]
            });
            var driverMarker = L.marker([${driverLat}, ${driverLng}], { icon: driverIcon })
                .addTo(map).bindPopup('Ambulance');
            L.polyline([[${lat},${lng}],[${driverLat},${driverLng}]], {
                color:'#E63946', weight:4, dashArray:'8,6'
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
  html,body,#map { width:100%; height:100%; background:#1A1B26; }
  .leaflet-tile-pane { filter: brightness(0.75) saturate(0.7) hue-rotate(180deg); }
</style>
</head>
<body>
<div id="map"></div>
<script>
  var map = L.map('map', {
    center: [${lat || 22.7196}, ${lng || 75.8577}],
    zoom: 14,
    zoomControl: false,
    attributionControl: false
  });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
  ${markers.join('\n')}

  document.addEventListener('message', function(e) {
    try {
      var d = JSON.parse(e.data);
      if (d.type === 'UPDATE_DRIVER') {
        if (typeof driverMarker !== 'undefined') {
          driverMarker.setLatLng([d.lat, d.lng]);
        }
      }
    } catch(err) {}
  });
  window.addEventListener('message', function(e) {
    try {
      var d = JSON.parse(e.data);
      if (d.type === 'UPDATE_DRIVER') {
        if (typeof driverMarker !== 'undefined') {
          driverMarker.setLatLng([d.lat, d.lng]);
        }
      }
    } catch(err) {}
  });
</script>
</body>
</html>`;
}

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
    const [mapReady, setMapReady] = useState(false);
    const socketRef = useRef(null);
    const webViewRef = useRef(null);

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
            // Update driver marker on the map in real-time
            if (webViewRef.current) {
                webViewRef.current.postMessage(JSON.stringify({
                    type: 'UPDATE_DRIVER',
                    lat: data.lat,
                    lng: data.lng,
                }));
            }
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

    // Build the Leaflet HTML with current state
    const mapHTML = buildMapHTML({
        lat: location?.latitude,
        lng: location?.longitude,
        driverLat: driverPos?.latitude,
        driverLng: driverPos?.longitude,
        hospital: hospitals[0] ? {
            lat: hospitals[0].coordinates[1],
            lng: hospitals[0].coordinates[0],
            name: hospitals[0].name,
        } : null,
    });

    return (
        <View style={s.container}>
            {/* Leaflet WebView Map */}
            <WebView
                ref={webViewRef}
                source={{ html: mapHTML }}
                style={s.map}
                originWhitelist={['*']}
                javaScriptEnabled
                onLoad={() => setMapReady(true)}
                scrollEnabled={false}
                bounces={false}
            />

            {/* Loading overlay while map loads */}
            {!mapReady && (
                <View style={s.mapLoading}>
                    <Text style={s.mapLoadingText}>Loading map...</Text>
                </View>
            )}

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

const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#1A1B26' },
    map: { flex: 1 },
    mapLoading: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: '#1A1B26',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 5,
    },
    mapLoadingText: {
        color: '#8D99AE',
        fontSize: 14,
    },
    sheet: {
        backgroundColor: '#2B2D42',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 16,
        paddingBottom: 32,
        borderTopWidth: 0.5,
        borderColor: '#3A3D52',
    },
    dragHandle: {
        width: 48,
        height: 4,
        backgroundColor: '#3A3D52',
        borderRadius: 2,
        alignSelf: 'center',
        marginBottom: 12,
    },
    statusPill: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'center',
        backgroundColor: '#0D3B24',
        borderRadius: 999,
        paddingHorizontal: 14,
        paddingVertical: 6,
        marginBottom: 12,
        gap: 8,
    },
    liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#2ECC71' },
    statusPillText: { color: '#2ECC71', fontSize: 12, fontWeight: '500' },
    sheetTitle: { color: '#F1FAEE', fontSize: 14, fontWeight: '500', marginBottom: 2 },
    sheetSub: { color: '#8D99AE', fontSize: 11, marginBottom: 10 },
    hospitalList: { marginBottom: 12 },
    hospitalCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#1A1B26',
        borderRadius: 10,
        borderWidth: 0.5,
        borderColor: '#3A3D52',
        padding: 10,
        marginBottom: 8,
    },
    hospitalLeft: { flex: 1 },
    hospitalName: { color: '#F1FAEE', fontSize: 13, fontWeight: '500' },
    hospitalMeta: { color: '#8D99AE', fontSize: 11, marginTop: 2 },
    etaBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 0.5, marginLeft: 8 },
    etaText: { fontSize: 11, fontWeight: '500' },
    idleText: { color: '#8D99AE', fontSize: 13, textAlign: 'center', marginVertical: 12 },
    sosBtn: { backgroundColor: '#E63946', padding: 16, borderRadius: 14, alignItems: 'center', marginTop: 4 },
    sosBtnSearching: { backgroundColor: '#E63946' },
    sosBtnDispatched: { backgroundColor: '#00B4D8' },
    sosBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', letterSpacing: 0.5 },
});