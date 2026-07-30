import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import './App.css';

const SERVER = 'http://localhost:5000';
const HOSPITAL_ID = 'PASTE_YOUR_HOSPITAL_ID_HERE';

export default function App() {
    const [beds, setBeds] = useState({ general: 24, icu: 12, trauma: 6 });
    const [incoming, setIncoming] = useState([]);
    const [connected, setConnected] = useState(false);
    const [tripsToday, setTripsToday] = useState(156);
    const [bumpKey, setBumpKey] = useState(null);
    const [removingIds, setRemovingIds] = useState([]);
    const socketRef = useRef(null);

    useEffect(() => {
        socketRef.current = io(SERVER);

        socketRef.current.on('connect', () => {
            setConnected(true);
            socketRef.current.emit('HOSPITAL_ONLINE', { hospitalId: HOSPITAL_ID });
        });

        socketRef.current.on('disconnect', () => setConnected(false));

        socketRef.current.on('INCOMING_PATIENT', (data) => {
            setIncoming((prev) => [data, ...prev]);
        });

        socketRef.current.on('TRIP_CONFIRMED', () => {
            setTripsToday((prev) => prev + 1);
        });

        return () => socketRef.current?.disconnect();
    }, []);

    const updateBed = (type, delta) => {
        const newVal = Math.max(0, beds[type] + delta);
        const newBeds = { ...beds, [type]: newVal };
        setBeds(newBeds);
        setBumpKey(type);
        setTimeout(() => setBumpKey(null), 200);
        socketRef.current?.emit('BED_UPDATE', {
            hospitalId: HOSPITAL_ID,
            bedType: type,
            count: newVal,
        });
    };

    const acceptPatient = (tripId) => {
        socketRef.current?.emit('HOSPITAL_ACCEPT', {
            tripId,
            hospitalId: HOSPITAL_ID,
        });
        setRemovingIds((prev) => [...prev, tripId]);
        setTimeout(() => {
            setIncoming((prev) => prev.filter((p) => p.tripId !== tripId));
            setRemovingIds((prev) => prev.filter((id) => id !== tripId));
        }, 350);
    };

    const redirectPatient = (tripId) => {
        setRemovingIds((prev) => [...prev, tripId]);
        setTimeout(() => {
            setIncoming((prev) => prev.filter((p) => p.tripId !== tripId));
            setRemovingIds((prev) => prev.filter((id) => id !== tripId));
        }, 350);
    };

    const totalBeds = beds.general + beds.icu + beds.trauma;

    const getBedBarColor = (val, max) => {
        const pct = val / max;
        if (pct > 0.5) return '#10B981';
        if (pct > 0.2) return '#FF6B35';
        return '#EF4444';
    };

    return (
        <div className="app">
            <aside className="sidebar">
                <div className="sidebar-brand">
                    <span className="brand-name">MedRoute</span>
                    <span className="brand-sub">Operations</span>
                    <span className="brand-ver">Hospital Center v1.0</span>
                </div>
                <nav className="sidebar-nav">
                    {[
                        { icon: '🏥', label: 'Live Ops', active: true },
                        { icon: '🛏️', label: 'Bed Registry' },
                        { icon: '🚨', label: 'Patient Queue' },
                        { icon: '👥', label: 'Staffing' },
                        { icon: '📊', label: 'Reports' },
                    ].map((item) => (
                        <a key={item.label} className={`nav-item ${item.active ? 'nav-item-active' : ''}`} href="#">
                            <span>{item.icon}</span>
                            <span>{item.label}</span>
                        </a>
                    ))}
                </nav>
                <div className="sidebar-footer">
                    <button className="new-entry-btn">+ New Entry</button>
                </div>
            </aside>

            <main className="main">
                <header className="dash-header">
                    <div className="header-left">
                        <h1 className="header-title">Central Command</h1>
                    </div>
                    <div className="header-right">
                        <div className={`live-badge ${connected ? 'live' : 'offline'}`}>
                            <span className="live-dot" />
                            {connected ? 'Live' : 'Offline'}
                        </div>
                        <button className="icon-btn">🔔</button>
                        <button className="icon-btn">⚙️</button>
                    </div>
                </header>

                <div className="content">
                    <div className="stats-row">
                        <div className="stat-card">
                            <span className="stat-label">AVAILABLE BEDS</span>
                            <span className="stat-num green">{totalBeds}</span>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">INCOMING PATIENTS</span>
                            <span className="stat-num red">{String(incoming.length).padStart(2, '0')}</span>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">TRIPS TODAY</span>
                            <span className="stat-num saffron">{tripsToday}</span>
                        </div>
                    </div>

                    <div className="grid-row">
                        <section className="bed-section">
                            <div className="section-header">
                                <h2 className="section-title">Bed Management</h2>
                            </div>
                            <div className="bed-list">
                                {[
                                    { key: 'general', label: 'General Ward', max: 30 },
                                    { key: 'icu', label: 'ICU / CCU', max: 20 },
                                    { key: 'trauma', label: 'Trauma Center', max: 10 },
                                ].map(({ key, label, max }) => (
                                    <div key={key} className="bed-row">
                                        <div className="bed-row-top">
                                            <span className="bed-label">{label}</span>
                                            <div className="bed-controls">
                                                <button className="bed-btn" onClick={() => updateBed(key, -1)}>
                                                    −
                                                </button>
                                                <span className={`bed-count ${bumpKey === key ? 'bump' : ''}`}>{beds[key]}</span>
                                                <button className="bed-btn" onClick={() => updateBed(key, 1)}>
                                                    +
                                                </button>
                                            </div>
                                        </div>
                                        <div className="bed-bar-wrap">
                                            <div
                                                className="bed-bar"
                                                style={{
                                                    width: `${(beds[key] / max) * 100}%`,
                                                    backgroundColor: getBedBarColor(beds[key], max),
                                                }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <button className="reconcile-btn">RECONCILE ALL REGISTRIES</button>
                        </section>

                        <section className="queue-section">
                            <div className="queue-header">
                                <div className="queue-title-row">
                                    <h2 className="section-title">Active Queue</h2>
                                    {incoming.length > 0 && <span className="incoming-badge">{incoming.length} INCOMING</span>}
                                </div>
                            </div>

                            <div className="queue-list">
                                {incoming.length === 0 && (
                                    <div className="empty-queue">
                                        <span>No incoming patients right now</span>
                                    </div>
                                )}
                                {incoming.map((p, i) => {
                                    const isUrgent = p.eta <= 5;
                                    const isRemoving = removingIds.includes(p.tripId);
                                    return (
                                        <div
                                            key={p.tripId || i}
                                            className={`patient-card ${isUrgent ? 'urgent' : ''} ${isRemoving ? 'removing' : ''}`}
                                        >
                                            <div className="patient-info">
                                                <div className="patient-top">
                                                    <span className={`eta-text ${isUrgent ? 'red' : 'blue'}`}>ETA {p.eta} min</span>
                                                    <span className={`status-badge ${isUrgent ? 'urgent-badge' : 'routine-badge'}`}>
                                                        {isUrgent ? 'URGENT' : 'ROUTINE'}
                                                    </span>
                                                </div>
                                                <h3 className="patient-name">Case #{p.tripId?.slice(-6).toUpperCase() || 'MR-0000'}</h3>
                                                <p className="patient-meta">Driver: {p.driver?.driverId || 'Unassigned'}</p>
                                            </div>
                                            <div className="patient-vitals">
                                                <div className="vital">
                                                    <span className="vital-label">Vitals</span>
                                                    <span className={`vital-val ${isUrgent ? 'red' : 'green'}`}>
                                                        {isUrgent ? 'CRITICAL' : 'STABLE'}
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="patient-actions">
                                                <button className="accept-btn" onClick={() => acceptPatient(p.tripId)}>
                                                    Accept
                                                </button>
                                                <button className="redirect-btn" onClick={() => redirectPatient(p.tripId)}>
                                                    Redirect
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    </div>

                    <section className="map-section">
                        <div className="map-overlay">
                            <div className="map-label">
                                <span>🗺️</span>
                                <div>
                                    <p className="map-region-label">CURRENT REGION</p>
                                    <p className="map-region-name">Metropolitan Sector</p>
                                </div>
                            </div>
                            <div className="map-amb amb1">
                                <span>🚑</span>
                                <div className="amb-tooltip">MED-74 (4m)</div>
                            </div>
                            <div className="map-amb amb2">
                                <span>🚑</span>
                                <div className="amb-tooltip">MED-12 (12m)</div>
                            </div>
                            <div className="map-hospital">
                                <span>🏥</span>
                                <div className="hosp-tooltip">Base Center</div>
                            </div>
                        </div>
                    </section>
                </div>
            </main>
        </div>
    );
}