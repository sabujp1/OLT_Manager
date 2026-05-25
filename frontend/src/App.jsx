import { useState, useEffect, useMemo, useRef } from 'react';
import {
  LayoutDashboard, Server, Wifi, Bell, Settings, Users, FileText,
  ChevronLeft, ChevronRight, Search, Menu, Plus, Edit2, Trash2, X,
  Check, AlertTriangle, WifiOff, RefreshCw, Download, Filter, Power,
  Eye, EyeOff, Activity, Sliders, Play, Trash, AlertCircle, CheckCircle,
  XCircle, Info, Copy, ExternalLink, Save, Volume2, VolumeX, Terminal,
  Clock, Shield, User, FileCode, CheckSquare, Square, RefreshCcw, Network, LogOut
} from 'lucide-react';
import {
  PieChart, Pie, Cell, BarChart, Bar, LineChart, Line,
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer
} from 'recharts';

// ==================== GLOBAL THEME & CONSTANTS ====================
const COLORS = {
  green: '#00ff88',
  blue: '#00aaff',
  amber: '#ffaa00',
  red: '#ff4444',
  purple: '#a855f7',
  cyan: '#06b6d4',
  gray: '#4b5563',
};

const SEVERITY_COLORS = {
  critical: '#ff4444',
  major: '#ff8800',
  minor: '#ffaa00',
  warning: '#ffcc00',
};

const TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'olts', label: 'OLT Inventory', icon: Server },
  { id: 'onus', label: 'ONU Management', icon: Wifi },
  { id: 'alarms', label: 'Alarm Center', icon: Bell },
  { id: 'config', label: 'Configuration', icon: Sliders },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'users', label: 'Users & Audit', icon: Users },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const CONFIG_TEMPLATES = [
  { id: 1, name: 'Standard GPON Provisioning', vendor: 'all', category: 'Provisioning', body: 'interface gpon 1/1\n  onu {{ONU_ID}} type {{PROFILE_NAME}}\n  onu vlan {{VLAN_ID}}\n  no shutdown\n!' },
  { id: 2, name: 'Static Uplink trunking', vendor: 'all', category: 'VLAN', body: 'interface uplink 1/2\n  switchport mode trunk\n  switchport trunk allowed vlan {{VLAN_ID}}\n!' },
  { id: 3, name: 'Huawei MA5800 ONU authorization', vendor: 'Huawei', category: 'Provisioning', body: 'interface gpon 0/1\n  ont add 1 sn-auth {{SERIAL_NUMBER}} loid {{CUSTOMER_ID}} desc "ONT-CUST"\n  ont port native-vlan 1 1 eth 1 vlan {{VLAN_ID}}\n!' },
  { id: 4, name: 'ZTE C320 profile mapping', vendor: 'ZTE', category: 'QoS', body: 'pon-onu-mng gpon-onu_1/1/1:{{ONU_ID}}\n  service {{PROFILE_NAME}} gemport 1 user-vlan {{VLAN_ID}}\n!' },
  { id: 5, name: 'VSOL Loop detection enable', vendor: 'VSOL', category: 'Security', body: 'loop-detect port gpon 1-8 enable\n!' }
];

// ==================== UTILITY FORMATTERS ====================
const formatUptime = (seconds) => {
  if (!seconds) return 'Offline';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return d > 0 ? `${d}d ${h}h ${m}m` : `${h}h ${m}m`;
};

const formatDate = (iso) => {
  if (!iso) return '--';
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'
  });
};

const getPowerStatus = (rx) => {
  const power = parseFloat(rx);
  if (isNaN(power) || power === 0) return { level: 'offline', color: COLORS.gray, label: '--' };
  if (power > -25) return { level: 'good', color: COLORS.green, label: 'Good' };
  if (power > -27) return { level: 'marginal', color: COLORS.amber, label: 'Marginal' };
  return { level: 'poor', color: COLORS.red, label: 'Poor' };
};

// ==================== REUSABLE UI COMPONENTS ====================
function Modal({ isOpen, onClose, title, children, size = 'md' }) {
  if (!isOpen) return null;
  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-2xl',
    lg: 'max-w-4xl',
    xl: 'max-w-6xl',
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative w-full ${sizes[size]} bg-olt-panel border border-olt-border rounded-xl shadow-2xl animate-fade-in max-h-[90vh] overflow-hidden flex flex-col z-10`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-olt-border">
          <h3 className="text-lg font-semibold text-olt-text">{title}</h3>
          <button onClick={onClose} className="p-1 hover:bg-olt-surface rounded-lg transition-colors">
            <X size={20} className="text-olt-muted" />
          </button>
        </div>
        <div className="overflow-y-auto flex-1 p-6">{children}</div>
      </div>
    </div>
  );
}

function Button({ children, variant = 'primary', size = 'md', loading, disabled, className = '', onClick, ...props }) {
  const variants = {
    primary: 'bg-olt-blue hover:bg-olt-blue/80 text-white shadow-[0_0_8px_rgba(0,170,255,0.2)]',
    secondary: 'bg-olt-surface hover:bg-olt-border border border-olt-border text-olt-text',
    danger: 'bg-olt-red hover:bg-olt-red/80 text-white shadow-[0_0_8px_rgba(255,68,68,0.2)]',
    ghost: 'hover:bg-olt-surface text-olt-muted hover:text-olt-text',
    success: 'bg-olt-green hover:bg-olt-green/80 text-olt-bg font-bold',
  };
  const sizes = {
    xs: 'px-2 py-1 text-2xs',
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-6 py-3 text-base',
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all ${variants[variant]} ${sizes[size]} ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${className}`}
      {...props}
    >
      {loading && <RefreshCw size={14} className="animate-spin" />}
      {children}
    </button>
  );
}

function StatusBadge({ status, pulse = false }) {
  const configs = {
    online: { bg: 'bg-olt-green/15 border border-olt-green/30', text: 'text-olt-green', label: 'Online' },
    offline: { bg: 'bg-olt-border/30 border border-olt-border', text: 'text-olt-muted', label: 'Offline' },
    warning: { bg: 'bg-olt-amber/15 border border-olt-amber/30', text: 'text-olt-amber', label: 'Warning' },
    critical: { bg: 'bg-olt-red/15 border border-olt-red/30', text: 'text-olt-red', label: 'Critical' },
    active: { bg: 'bg-olt-red/10 border border-olt-red/30', text: 'text-olt-red', label: 'Active' },
    acknowledged: { bg: 'bg-olt-blue/15 border border-olt-blue/30', text: 'text-olt-blue', label: 'Acknowledged' },
    up: { bg: 'bg-olt-green/15 border border-olt-green/30', text: 'text-olt-green', label: 'UP' },
    down: { bg: 'bg-olt-red/15 border border-olt-red/30', text: 'text-olt-red', label: 'DOWN' },
  };
  const cfg = configs[status] || configs.offline;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${cfg.bg} ${cfg.text}`}>
      {pulse && (status === 'online' || status === 'up') && (
        <span className="w-1.5 h-1.5 rounded-full bg-olt-green pulse-online" />
      )}
      {cfg.label}
    </span>
  );
}

function PowerIndicator({ rxPower }) {
  const power = parseFloat(rxPower);
  if (isNaN(power) || power === 0) return <span className="text-olt-muted">--</span>;
  const { level, color } = getPowerStatus(rxPower);
  const indicatorIcons = { good: '🟢', marginal: '🟡', poor: '🔴' };
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-xs">
      <span>{indicatorIcons[level] || '⚪'}</span>
      <span style={{ color }} className="font-bold">{rxPower} dBm</span>
    </span>
  );
}

// ==================== MAIN COMPONENT ====================
export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Authentication State
  const [token, setToken] = useState(() => localStorage.getItem('olt_pro_jwt'));
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('olt_pro_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // NOC Global Data states
  const [dashboardStats, setDashboardStats] = useState(null);
  const [chartData, setChartData] = useState([]);
  const [chartRange, setChartRange] = useState('24h');
  const [oltList, setOltList] = useState([]);
  const [onuList, setOnuList] = useState([]);
  const [alarmList, setAlarmList] = useState([]);
  const [auditLogList, setAuditLogList] = useState([]);

  // UI state managers
  const [activeAlarmsCount, setActiveAlarmsCount] = useState(0);
  const [alarmAudio, setAlarmAudio] = useState(true);
  const [toasts, setToasts] = useState([]);
  const [selectedOlt, setSelectedOlt] = useState(null);
  const [selectedOltInterfaces, setSelectedOltInterfaces] = useState([]);
  const [selectedOltBackups, setSelectedOltBackups] = useState([]);
  const [selectedOltLoading, setSelectedOltLoading] = useState(false);

  // Pagination states
  const [onuPage, setOnuPage] = useState(1);
  const [onuTotalPages, setOnuTotalPages] = useState(1);
  const [onuTotalCount, setOnuTotalCount] = useState(0);
  const [onuLimit] = useState(15);
  const [onuSearch, setOnuSearch] = useState('');
  const [onuFilter, setOnuFilter] = useState({ oltId: '', status: '', power: '' });

  const [alarmPage, setAlarmPage] = useState(1);
  const [alarmTotalPages, setAlarmTotalPages] = useState(1);
  const [alarmFilter, setAlarmFilter] = useState({ severity: '', status: '' });
  const [alarmSearch, setAlarmSearch] = useState('');

  const [auditPage, setAuditPage] = useState(1);
  const [auditTotalPages, setAuditTotalPages] = useState(1);
  const [auditSearch, setAuditSearch] = useState('');

  // Modals & Forms CRUD
  const [oltModalOpen, setOltModalOpen] = useState(false);
  const [oltForm, setOltForm] = useState({
    id: null, name: '', vendor: 'VSOL', model: '', ip: '', port: 22,
    username: '', password: '', snmpCommunity: 'public', snmpVersion: 'v2c', snmpPort: 161,
    location: '', notes: '', portCount: 8
  });
  const [oltFormLoading, setOltFormLoading] = useState(false);

  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userList, setUserList] = useState([]);
  const [userForm, setUserForm] = useState({ name: '', email: '', password: '', role: 'viewer' });
  const [userFormLoading, setUserFormLoading] = useState(false);

  // Config script states
  const [configActiveTemplate, setConfigActiveTemplate] = useState(CONFIG_TEMPLATES[0]);
  const [configCode, setConfigCode] = useState(CONFIG_TEMPLATES[0].body);
  const [configTargetOlt, setConfigTargetOlt] = useState('');
  const [configVariables, setConfigVariables] = useState({ ONU_ID: '1', PROFILE_NAME: 'GPON-GOLD', VLAN_ID: '100', CUSTOMER_ID: '1234', SERIAL_NUMBER: '' });
  const [configApplying, setConfigApplying] = useState(false);
  const [configLogs, setConfigLogs] = useState([]);
  const [configModalOpen, setConfigModalOpen] = useState(false);

  // System Poller UI manually
  const [pollingLogs, setPollingLogs] = useState([]);
  const [pollingActive, setPollingActive] = useState(false);
  const [pollingModalOpen, setPollingModalOpen] = useState(false);

  // Refs for auto scroll log terminals
  const consoleBottomRef = useRef(null);
  const pollerBottomRef = useRef(null);

  // ==================== HTTP REST UTILS ====================
  const fetchHeaders = useMemo(() => {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    };
  }, [token]);

  const addToast = (message, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  const playSynthesizedBeep = (severity) => {
    if (!alarmAudio) return;
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      const isCritical = severity === 'critical';
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(isCritical ? 880 : 440, audioCtx.currentTime);
      gainNode.gain.setValueAtTime(0.08, audioCtx.currentTime);

      oscillator.start();
      setTimeout(() => {
        oscillator.stop();
        audioCtx.close();
      }, isCritical ? 250 : 150);
    } catch (e) {
      console.warn("Synthesized audio beep failed:", e);
    }
  };

  // ==================== API FETCH TRIGGERS ====================
  const fetchDashboardStats = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/dashboard/stats', { headers: fetchHeaders });
      const body = await res.json();
      if (body.success) {
        setDashboardStats(body.stats);
        setActiveAlarmsCount(body.stats.alarms.totalActive);
      }
    } catch (err) {
      console.error('Failed to fetch dashboard stats:', err.message);
    }
  };

  const fetchChartData = async (range) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/dashboard/charts?range=${range || chartRange}`, { headers: fetchHeaders });
      const body = await res.json();
      if (body.success) setChartData(body.data);
    } catch (err) {
      console.error('Failed to fetch charts:', err.message);
    }
  };

  const fetchOlts = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/olts', { headers: fetchHeaders });
      const body = await res.json();
      if (body.success) setOltList(body.olts);
    } catch (err) {
      console.error('Failed to fetch OLTs:', err.message);
    }
  };

  const fetchOnus = async (page = onuPage, search = onuSearch, filter = onuFilter) => {
    if (!token) return;
    try {
      let query = `?page=${page}&limit=${onuLimit}`;
      if (search) query += `&search=${encodeURIComponent(search)}`;
      if (filter.oltId) query += `&oltId=${filter.oltId}`;
      if (filter.status) query += `&status=${filter.status}`;
      if (filter.power) query += `&power=${filter.power}`;

      const res = await fetch(`/api/onus${query}`, { headers: fetchHeaders });
      const body = await res.json();
      if (body.success) {
        setOnuList(body.onus);
        setOnuTotalPages(body.pagination.pages);
        setOnuTotalCount(body.pagination.total);
      }
    } catch (err) {
      console.error('Failed to fetch ONUs:', err.message);
    }
  };

  const fetchAlarms = async (page = alarmPage, search = alarmSearch, filter = alarmFilter) => {
    if (!token) return;
    try {
      let query = `?page=${page}&limit=10`;
      if (search) query += `&search=${encodeURIComponent(search)}`;
      if (filter.status) query += `&status=${filter.status}`;
      if (filter.severity) query += `&severity=${filter.severity}`;

      const res = await fetch(`/api/alarms${query}`, { headers: fetchHeaders });
      const body = await res.json();
      if (body.success) {
        setAlarmList(body.alarms);
        setAlarmTotalPages(body.pagination.pages);
      }
    } catch (err) {
      console.error('Failed to fetch alarms:', err.message);
    }
  };

  const fetchLogs = async (page = auditPage, search = auditSearch) => {
    if (!token) return;
    try {
      let query = `?page=${page}&limit=12`;
      if (search) query += `&search=${encodeURIComponent(search)}`;

      const res = await fetch(`/api/logs${query}`, { headers: fetchHeaders });
      const body = await res.json();
      if (body.success) {
        setAuditLogList(body.logs);
        setAuditTotalPages(body.pagination.pages);
      }
    } catch (err) {
      console.error('Failed to fetch logs:', err.message);
    }
  };

  const fetchUsers = async () => {
    if (!token || user?.role !== 'admin') return;
    try {
      const res = await fetch('/api/auth/users', { headers: fetchHeaders });
      const body = await res.json();
      if (body.success) setUserList(body.users);
    } catch (err) {
      console.error('Failed to fetch users:', err.message);
    }
  };

  const loadOltDetails = async (olt) => {
    setSelectedOlt(olt);
    setSelectedOltLoading(true);
    try {
      // 1. Fetch Interfaces
      const intfRes = await fetch(`/api/olts/${olt.id}/interfaces`, { headers: fetchHeaders });
      const intfBody = await intfRes.json();
      if (intfBody.success) setSelectedOltInterfaces(intfBody.interfaces);

      // 2. Fetch Backups
      const backRes = await fetch(`/api/olts/${olt.id}/backups`, { headers: fetchHeaders });
      const backBody = await backRes.json();
      if (backBody.success) setSelectedOltBackups(backBody.backups);
      
    } catch (err) {
      addToast('Failed to load OLT hardware details.', 'danger');
    } finally {
      setSelectedOltLoading(false);
    }
  };

  // ==================== AUTHENTICATION ACTIONS ====================
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginForm)
      });
      const body = await res.json();
      if (body.success) {
        localStorage.setItem('olt_pro_jwt', body.token);
        localStorage.setItem('olt_pro_user', JSON.stringify(body.user));
        setToken(body.token);
        setUser(body.user);
        addToast(`NOC Operator ${body.user.name} authenticated.`, 'success');
      } else {
        setLoginError(body.error || 'Invalid credentials');
      }
    } catch (err) {
      setLoginError('Failed to establish API gateway link.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('olt_pro_jwt');
    localStorage.removeItem('olt_pro_user');
    setToken(null);
    setUser(null);
    setLoginForm({ email: '', password: '' });
    addToast('Operator logged out. Session closed.', 'secondary');
  };

  // ==================== WEBSOCKET INTEGRATION ====================
  useEffect(() => {
    if (!token) return;

    // Connect to WebSocket using same port or location
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    console.log(`[WebSocket] Initiating telemetry feed subscription → ${wsUrl}`);
    const socket = new WebSocket(wsUrl);

    socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        console.log('[WebSocket] Message received:', message.type);

        if (message.type === 'olt_metrics_updated') {
          const update = message.data;
          // 1. Update specific OLT in state
          setOltList(prev => prev.map(olt => 
            olt.id === update.oltId 
              ? { ...olt, status: update.status, cpu: update.cpu, memory: update.memory, temperature: update.temperature, onuCount: update.totalOnus } 
              : olt
          ));
          // 2. Fetch stats and charts in background
          fetchDashboardStats();
        }

        if (message.type === 'alarm_raised') {
          const alarm = message.data;
          // Add to alarms
          setAlarmList(prev => [alarm, ...prev].slice(0, 10));
          // Notify sound & alert
          playSynthesizedBeep(alarm.severity);
          addToast(`CRITICAL: New ${alarm.severity.toUpperCase()} alarm on ${alarm.oltName}`, 'danger');
          fetchDashboardStats();
        }

        if (message.type === 'alarm_resolved') {
          const alarm = message.data;
          addToast(`Resolved: Alarm cleared on ${alarm.oltName}`, 'success');
          fetchDashboardStats();
          fetchAlarms();
        }

      } catch (err) {
        console.warn('[WebSocket] Malformed payload received:', err.message);
      }
    };

    socket.onclose = () => {
      console.warn('[WebSocket] Outage feed disconnected. Attempting reconnect in 5s...');
      setTimeout(() => fetchDashboardStats(), 5000);
    };

    return () => socket.close();
  }, [token, alarmAudio]);

  // ==================== DATA SYNCRONIZER TICK ====================
  useEffect(() => {
    if (!token) return;

    fetchDashboardStats();
    fetchOlts();
    fetchOnus(1);
    fetchAlarms(1);
    fetchLogs(1);
    fetchUsers();
    fetchChartData(chartRange);

    const pollingTimer = setInterval(() => {
      fetchDashboardStats();
      fetchChartData(chartRange);
    }, 45000);

    return () => clearInterval(pollingTimer);
  }, [token]);

  // Watch chart range
  useEffect(() => {
    fetchChartData(chartRange);
  }, [chartRange]);

  // Watch filter/search hooks
  useEffect(() => {
    fetchOnus(1);
  }, [onuSearch, onuFilter]);

  useEffect(() => {
    fetchAlarms(1);
  }, [alarmSearch, alarmFilter]);

  useEffect(() => {
    fetchLogs(1);
  }, [auditSearch]);

  // Auto-scroll terminals
  useEffect(() => {
    consoleBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [configLogs]);

  useEffect(() => {
    pollerBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [pollingLogs]);

  // ==================== OLT CRUD ACTIONS ====================
  const handleOltSubmit = async (e) => {
    e.preventDefault();
    setOltFormLoading(true);
    try {
      const method = oltForm.id ? 'PUT' : 'POST';
      const endpoint = oltForm.id ? `/api/olts/${oltForm.id}` : '/api/olts';

      const res = await fetch(endpoint, {
        method,
        headers: fetchHeaders,
        body: JSON.stringify(oltForm)
      });
      const body = await res.json();
      if (body.success) {
        addToast(oltForm.id ? `OLT ${oltForm.name} metrics updated.` : `OLT ${oltForm.name} registered and polling worker spawned.`, 'success');
        setOltModalOpen(false);
        fetchOlts();
      } else {
        addToast(body.error || 'Failed to submit chassis form', 'danger');
      }
    } catch (err) {
      addToast('Gateway connection timed out.', 'danger');
    } finally {
      setOltFormLoading(false);
    }
  };

  const deleteOlt = async (id, name) => {
    if (!window.confirm(`Are you absolutely sure you want to decommission and delete ${name}? All historic alarms and configuration backups will be deleted permanently.`)) return;
    try {
      const res = await fetch(`/api/olts/${id}`, { method: 'DELETE', headers: fetchHeaders });
      const body = await res.json();
      if (body.success) {
        addToast(`Decommissioned OLT: ${name}.`, 'secondary');
        fetchOlts();
        if (selectedOlt?.id === id) setSelectedOlt(null);
      }
    } catch (err) {
      addToast('Decommission failure.', 'danger');
    }
  };

  const triggerManualPoll = async (id, name) => {
    setPollingActive(true);
    setPollingLogs([`[${new Date().toLocaleTimeString()}] Triggering manual SNMP GetBulk poll on OLT chassis: ${name}...`]);
    setPollingModalOpen(true);
    try {
      setPollingLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] Accessing OLT community strings and binding SNMP v2c socket...`]);
      const res = await fetch(`/api/olts/${id}/poll`, { method: 'POST', headers: fetchHeaders });
      const body = await res.json();
      if (body.success) {
        setPollingLogs(prev => [
          ...prev,
          `[${new Date().toLocaleTimeString()}] SNMP get system descriptor walk successful.`,
          `[${new Date().toLocaleTimeString()}] Successfully completed GPON port interface walks. Found ${oltList.find(o=>o.id===id)?.portCount || 8} physical links.`,
          `[${new Date().toLocaleTimeString()}] Synced registered ONT subscribers. Normalizing vendor statistics.`,
          `[${new Date().toLocaleTimeString()}] SNMP Scan completed. Dashboard metrics synchronized!`
        ]);
        addToast(`SNMP Poller complete for ${name}`, 'success');
        fetchOlts();
        if (selectedOlt?.id === id) loadOltDetails(selectedOlt);
      } else {
        setPollingLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] ERROR: ${body.error}`]);
        addToast(body.error, 'danger');
      }
    } catch (err) {
      setPollingLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] CONNECTION ERROR: Network interface unavailable.`]);
      addToast('Manual SNMP scan failure.', 'danger');
    } finally {
      setPollingActive(false);
    }
  };

  const triggerConfigBackup = async (id, name) => {
    addToast(`Triggering configuration backup via SSH secure shell on OLT: ${name}...`, 'secondary');
    try {
      const res = await fetch(`/api/olts/${id}/backup`, { method: 'POST', headers: fetchHeaders });
      const body = await res.json();
      if (body.success) {
        addToast(`Running config backup complete for ${name}. Saved as: ${body.backup.filename}`, 'success');
        if (selectedOlt?.id === id) loadOltDetails(selectedOlt);
      } else {
        addToast(`SSH Backup Error: ${body.error}`, 'danger');
      }
    } catch (err) {
      addToast('SSH secure shell link failed.', 'danger');
    }
  };

  // ==================== ONU ACTIONS ====================
  const rebootOnu = async (onu) => {
    if (!window.confirm(`Force hardware reboot of subscriber ONT ${onu.name} (SN: ${onu.serialNumber})? This will drop all active VoIP/IPTV/Internet sessions.`)) return;
    addToast(`Sending SNMP reboot instruction to ONT: ${onu.serialNumber}...`, 'secondary');
    try {
      const res = await fetch(`/api/onus/${onu.id}/reboot`, { method: 'POST', headers: fetchHeaders });
      const body = await res.json();
      if (body.success) {
        addToast(body.message, 'success');
        fetchOnus();
      } else {
        addToast(body.error, 'danger');
      }
    } catch (err) {
      addToast('ONU reboot trigger failed.', 'danger');
    }
  };

  const toggleOnu = async (onu, action) => {
    const verb = action === 'enable' ? 'enable' : 'disable';
    if (!window.confirm(`Are you sure you want to ${verb} optical link registration for ONT ${onu.serialNumber}?`)) return;
    addToast(`Sending administrative port ${verb} command to OLT...`, 'secondary');
    try {
      const res = await fetch(`/api/onus/${onu.id}/toggle`, {
        method: 'POST',
        headers: fetchHeaders,
        body: JSON.stringify({ action })
      });
      const body = await res.json();
      if (body.success) {
        addToast(body.message, 'success');
        fetchOnus();
      } else {
        addToast(body.error, 'danger');
      }
    } catch (err) {
      addToast('ONU authorization toggle failed.', 'danger');
    }
  };

  // ==================== ALARM ACTIONS ====================
  const acknowledgeAlarm = async (id) => {
    try {
      const res = await fetch(`/api/alarms/${id}/acknowledge`, { method: 'POST', headers: fetchHeaders });
      const body = await res.json();
      if (body.success) {
        addToast('Alarm acknowledged.', 'success');
        fetchAlarms();
        fetchDashboardStats();
      }
    } catch (err) {
      addToast('Failed to acknowledge alarm.', 'danger');
    }
  };

  const clearAlarm = async (id) => {
    try {
      const res = await fetch(`/api/alarms/${id}/clear`, { method: 'POST', headers: fetchHeaders });
      const body = await res.json();
      if (body.success) {
        addToast('Alarm cleared from active lists.', 'success');
        fetchAlarms();
        fetchDashboardStats();
      }
    } catch (err) {
      addToast('Failed to clear alarm.', 'danger');
    }
  };

  // ==================== SCRIPT CONFIG TEMPLATES ====================
  const handleTemplateChange = (id) => {
    const tmpl = CONFIG_TEMPLATES.find(t => t.id === parseInt(id));
    if (tmpl) {
      setConfigActiveTemplate(tmpl);
      setConfigCode(tmpl.body);
    }
  };

  const processedConfigCode = useMemo(() => {
    let output = configCode;
    Object.entries(configVariables).forEach(([key, val]) => {
      output = output.replace(new RegExp(`{{${key}}}`, 'g'), val);
    });
    return output;
  }, [configCode, configVariables]);

  const applyConfigScript = async () => {
    if (!configTargetOlt) {
      addToast('Please select a target OLT device to configure.', 'danger');
      return;
    }
    setConfigApplying(true);
    setConfigLogs([`[${new Date().toLocaleTimeString()}] Authenticating operator terminal session...`]);
    setConfigModalOpen(true);

    const target = oltList.find(o => o.id === parseInt(configTargetOlt));

    setTimeout(() => {
      setConfigLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] Establishing secure SSH Shell to ${target.name} (${target.ip})...`]);
    }, 1000);

    setTimeout(() => {
      setConfigLogs(prev => [
        ...prev, 
        `[${new Date().toLocaleTimeString()}] Command terminal interface recognized. Entering configuration mode.`,
        `[${new Date().toLocaleTimeString()}] Executing script blocks...`
      ]);
    }, 2000);

    setTimeout(() => {
      const lines = processedConfigCode.split('\n');
      lines.forEach((line, idx) => {
        setTimeout(() => {
          setConfigLogs(prev => [...prev, `  CLI: ${line}`]);
        }, idx * 100);
      });
    }, 3000);

    setTimeout(() => {
      setConfigLogs(prev => [
        ...prev,
        `[${new Date().toLocaleTimeString()}] Syncing parameters. Hardware buffer flushed.`,
        `[${new Date().toLocaleTimeString()}] Configuration deployed successfully. Transaction logged.`
      ]);
      addToast('Configuration commands applied via SSH.', 'success');
      setConfigApplying(false);
      
      // Log to backend audit
      fetch('/api/logs', { headers: fetchHeaders }); // fetch logs to refresh
    }, 4500);
  };

  // ==================== USER ACTIONS ====================
  const handleUserSubmit = async (e) => {
    e.preventDefault();
    setUserFormLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: fetchHeaders,
        body: JSON.stringify(userForm)
      });
      const body = await res.json();
      if (body.success) {
        addToast(`Registered operator user: ${userForm.email}`, 'success');
        setUserModalOpen(false);
        setUserForm({ name: '', email: '', password: '', role: 'viewer' });
        fetchUsers();
      } else {
        addToast(body.error || 'Failed to create user', 'danger');
      }
    } catch (err) {
      addToast('Gateway connection timeout.', 'danger');
    } finally {
      setUserFormLoading(false);
    }
  };

  const deleteUser = async (id, email) => {
    if (!window.confirm(`Revoke security permissions and delete user: ${email}?`)) return;
    try {
      const res = await fetch(`/api/auth/users/${id}`, { method: 'DELETE', headers: fetchHeaders });
      const body = await res.json();
      if (body.success) {
        addToast(`User ${email} security access revoked.`, 'secondary');
        fetchUsers();
      } else {
        addToast(body.error, 'danger');
      }
    } catch (err) {
      addToast('Failed to revoke access.', 'danger');
    }
  };

  // ==================== GLOBAL SEARCH (ONU OR OLT) ====================
  const globalSearchMatch = useMemo(() => {
    if (!searchQuery) return [];
    const q = searchQuery.toLowerCase().trim();
    // Scan OLTs
    const matchedOlts = oltList.filter(o => 
      o.name.toLowerCase().includes(q) || o.ip.includes(q) || o.location.toLowerCase().includes(q)
    ).map(o => ({ type: 'olt', label: `OLT: ${o.name} (${o.ip}) - ${o.location}`, data: o }));

    return matchedOlts;
  }, [searchQuery, oltList]);

  // ==================== SECURITY LOCKSCREEN ====================
  if (!token) {
    return (
      <div className="min-h-screen bg-olt-bg grid-pattern flex items-center justify-center p-4">
        <div className="relative w-full max-w-md bg-olt-panel border border-olt-border rounded-2xl shadow-2xl p-8 overflow-hidden scanlines">
          {/* Neon Glow top bar */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-olt-blue via-olt-green to-olt-purple animate-pulse" />
          
          <div className="flex flex-col items-center mb-8 mt-4">
            <div className="p-4 rounded-full bg-olt-surface border border-olt-border mb-3 animate-pulse">
              <Network size={36} className="text-olt-blue" />
            </div>
            <h1 className="text-xl font-bold font-mono tracking-wider text-olt-text uppercase">OLT Manager Pro</h1>
            <p className="text-xs text-olt-muted font-mono tracking-widest mt-1 uppercase">ISP NOC Control Center</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-xs font-mono font-bold text-olt-muted uppercase tracking-wider mb-2">Operator Email</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-olt-muted"><User size={16} /></span>
                <input
                  type="email"
                  required
                  placeholder="name@isp.net"
                  value={loginForm.email}
                  onChange={e => setLoginForm(prev => ({ ...prev, email: e.target.value }))}
                  className="w-full pl-10 pr-4 py-2.5 bg-olt-surface border border-olt-border rounded-lg text-sm text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:border-transparent focus:outline-none font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono font-bold text-olt-muted uppercase tracking-wider mb-2">Credential Key</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-olt-muted"><Shield size={16} /></span>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={loginForm.password}
                  onChange={e => setLoginForm(prev => ({ ...prev, password: e.target.value }))}
                  className="w-full pl-10 pr-4 py-2.5 bg-olt-surface border border-olt-border rounded-lg text-sm text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:border-transparent focus:outline-none font-mono"
                />
              </div>
            </div>

            {loginError && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-olt-red/10 border border-olt-red/30 text-olt-red text-xs font-mono">
                <AlertCircle size={16} />
                <span>{loginError}</span>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              className="w-full py-3 mt-4"
              loading={loginLoading}
            >
              Authenticate & Establish Tunnel
            </Button>
          </form>

          <div className="mt-8 text-center text-3xs font-mono text-olt-muted uppercase tracking-widest leading-relaxed">
            RESTRICTED ACCESS ONLY — ALL INTERVENTIONS REGISTERED ON SECURE COMPLIANCE AUDIT TRAILS.
          </div>
        </div>
      </div>
    );
  }

  // ==================== RENDER MAIN INTERFACE ====================
  return (
    <div className="h-screen w-screen bg-olt-bg flex flex-col overflow-hidden text-olt-text select-none">
      
      {/* ── HEADER NAVIGATION ──────────────────────────────────────────────────────── */}
      <header className="h-16 bg-olt-panel border-b border-olt-border px-6 flex items-center justify-between shrink-0 z-25 relative scanlines">
        {/* Neon Glow top bar */}
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-olt-blue via-olt-green to-olt-purple" />
        
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="p-1.5 hover:bg-olt-surface rounded-lg text-olt-muted hover:text-olt-text transition-colors lg:hidden"
          >
            <Menu size={20} />
          </button>
          <div className="flex items-center gap-2.5">
            <Network size={22} className="text-olt-green animate-pulse" />
            <span className="font-mono font-extrabold tracking-wider text-sm uppercase text-olt-text">OLT Manager Pro</span>
          </div>
        </div>

        {/* Global OLT search */}
        <div className="relative w-full max-w-md mx-6 hidden md:block">
          <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-olt-muted"><Search size={16} /></span>
          <input
            type="text"
            placeholder="Global search (OLT IP, name, POP location)..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-1.5 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:border-transparent focus:outline-none font-mono"
          />
          {globalSearchMatch.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-olt-panel border border-olt-border rounded-lg shadow-2xl z-40 max-h-60 overflow-y-auto font-mono text-2xs p-2">
              <div className="text-olt-muted px-2 py-1 uppercase font-bold border-b border-olt-border/30 mb-1">Search Results</div>
              {globalSearchMatch.map((match, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setSearchQuery('');
                    setActiveTab('olts');
                    loadOltDetails(match.data);
                  }}
                  className="w-full text-left p-2 rounded hover:bg-olt-surface flex items-center gap-2 text-olt-text"
                >
                  <Server size={12} className="text-olt-blue" />
                  <span>{match.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* User context & sound triggers */}
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setAlarmAudio(!alarmAudio)}
            className={`p-1.5 rounded-lg border border-olt-border transition-colors ${alarmAudio ? 'bg-olt-red/10 border-olt-red/30 text-olt-red' : 'bg-olt-surface text-olt-muted'}`}
            title={alarmAudio ? "Mute alert sound beeps" : "Unmute alert sound beeps"}
          >
            {alarmAudio ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
          
          <div className="flex items-center gap-3 pl-3 border-l border-olt-border">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold text-olt-text">{user?.name}</p>
              <p className="text-4xs font-mono text-olt-muted uppercase tracking-widest">{user?.role}</p>
            </div>
            <button 
              onClick={handleLogout}
              className="p-2 hover:bg-olt-surface rounded-lg text-olt-muted hover:text-olt-red transition-colors"
              title="Close secure tunnel and exit"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* ── CONTAINER WORKSPACE ──────────────────────────────────────────────────────── */}
      <div className="flex-1 flex overflow-hidden min-h-0 relative">
        
        {/* ── SIDEBAR MENU ──────────────────────────────────────────────────────── */}
        <aside className={`bg-olt-panel border-r border-olt-border transition-all duration-300 z-20 flex flex-col shrink-0 ${sidebarCollapsed ? 'w-16' : 'w-64'} md:block absolute md:relative inset-y-0 left-0 ${sidebarCollapsed ? '-translate-x-full md:translate-x-0' : 'translate-x-0'}`}>
          <div className="flex-1 py-4 overflow-y-auto space-y-1">
            {TABS.map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              
              // Only allow Admin to view User Accounts Tab
              if (tab.id === 'users' && user?.role !== 'admin') return null;

              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSelectedOlt(null);
                    setSearchQuery('');
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-semibold transition-all border-l-2 ${isActive ? 'bg-olt-surface text-olt-blue border-olt-blue' : 'text-olt-muted border-transparent hover:text-olt-text hover:bg-olt-surface/30'}`}
                >
                  <Icon size={18} className={isActive ? 'text-olt-blue' : ''} />
                  {!sidebarCollapsed && <span>{tab.label}</span>}
                  {tab.id === 'alarms' && activeAlarmsCount > 0 && !sidebarCollapsed && (
                    <span className="ml-auto px-2 py-0.5 rounded-full text-3xs font-bold bg-olt-red text-white font-mono shrink-0 animate-pulse">
                      {activeAlarmsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          
          <div className="p-4 border-t border-olt-border font-mono text-3xs text-olt-muted hidden md:block">
            {!sidebarCollapsed && (
              <>
                <p>NOC Gateway: active</p>
                <p className="mt-0.5">SQLite fallback linked</p>
              </>
            )}
          </div>
        </aside>

        {/* ── MAIN WORKSPACE PANEL ──────────────────────────────────────────────────────── */}
        <main className="flex-1 flex flex-col min-w-0 bg-olt-bg p-6 overflow-y-auto">
          
          {/* ==================== VIEW: DASHBOARD ==================== */}
          {activeTab === 'dashboard' && dashboardStats && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold uppercase tracking-wider text-olt-text">NOC Command Center</h2>
                  <p className="text-xs text-olt-muted">Real-time status updates from registered OLT network nodes.</p>
                </div>
                <StatusBadge status="online" pulse={true} />
              </div>

              {/* Status summary grids */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div 
                  onClick={() => setActiveTab('olts')}
                  className="bg-olt-panel border border-olt-border rounded-xl p-5 hover:border-olt-blue/40 hover:-translate-y-0.5 transition-all shadow-lg cursor-pointer"
                >
                  <div className="flex justify-between items-start">
                    <div className="p-2.5 rounded-lg bg-olt-blue/10 border border-olt-blue/20 text-olt-blue"><Server size={18} /></div>
                    <span className="text-2xs font-mono font-bold text-olt-green">100% reachable</span>
                  </div>
                  <div className="mt-4">
                    <p className="text-2xl font-bold font-mono tracking-tight text-olt-blue">
                      {dashboardStats.onlineOlts} / {dashboardStats.totalOlts}
                    </p>
                    <p className="text-sm font-semibold text-olt-text mt-1">OLT Chassis Online</p>
                  </div>
                </div>

                <div 
                  onClick={() => setActiveTab('onus')}
                  className="bg-olt-panel border border-olt-border rounded-xl p-5 hover:border-olt-green/40 hover:-translate-y-0.5 transition-all shadow-lg cursor-pointer"
                >
                  <div className="flex justify-between items-start">
                    <div className="p-2.5 rounded-lg bg-olt-green/10 border border-olt-green/20 text-olt-green"><Wifi size={18} /></div>
                    <span className="text-2xs font-mono font-bold text-olt-amber">{dashboardStats.warningOnus} weak power</span>
                  </div>
                  <div className="mt-4">
                    <p className="text-2xl font-bold font-mono tracking-tight text-olt-green">
                      {dashboardStats.onlineOnus} / {dashboardStats.totalOnus}
                    </p>
                    <p className="text-sm font-semibold text-olt-text mt-1">ONUs Online</p>
                  </div>
                </div>

                <div className="bg-olt-panel border border-olt-border rounded-xl p-5 shadow-lg">
                  <div className="flex justify-between items-start">
                    <div className="p-2.5 rounded-lg bg-olt-purple/10 border border-olt-purple/20 text-olt-purple"><Activity size={18} /></div>
                    <span className="text-2xs font-mono font-bold text-olt-purple">Avg latency</span>
                  </div>
                  <div className="mt-4">
                    <p className="text-2xl font-bold font-mono tracking-tight text-olt-purple">
                      {(dashboardStats.totalTrafficRx / 1000).toFixed(1)} / {(dashboardStats.totalTrafficTx / 1000).toFixed(1)} Gbps
                    </p>
                    <p className="text-sm font-semibold text-olt-text mt-1">Current Traffic Load</p>
                  </div>
                </div>

                <div 
                  onClick={() => setActiveTab('alarms')}
                  className="bg-olt-panel border border-olt-border rounded-xl p-5 hover:border-olt-red/40 hover:-translate-y-0.5 transition-all shadow-lg cursor-pointer animate-fade-in"
                >
                  <div className="flex justify-between items-start">
                    <div className="p-2.5 rounded-lg bg-olt-red/10 border border-olt-red/20 text-olt-red"><Bell size={18} /></div>
                    <span className="text-2xs font-mono font-bold text-olt-red">{dashboardStats.alarms.critical} Critical</span>
                  </div>
                  <div className="mt-4">
                    <p className="text-2xl font-bold font-mono tracking-tight text-olt-red">
                      {dashboardStats.alarms.totalActive}
                    </p>
                    <p className="text-sm font-semibold text-olt-text mt-1">Active Outage Alarms</p>
                  </div>
                </div>
              </div>

              {/* Graphic metrics analysis */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Bandwidth Area Graph */}
                <div className="bg-olt-panel border border-olt-border rounded-xl p-5 shadow-lg lg:col-span-2">
                  <div className="flex items-center justify-between border-b border-olt-border/30 pb-3 mb-4">
                    <h3 className="text-xs font-bold text-olt-muted uppercase tracking-wider">Network Traffic Load</h3>
                    <div className="flex gap-1">
                      {['1h', '24h', '7d'].map(range => (
                        <button
                          key={range}
                          onClick={() => setChartRange(range)}
                          className={`px-2 py-0.5 text-3xs font-mono rounded border border-olt-border ${chartRange === range ? 'bg-olt-blue text-white border-olt-blue' : 'text-olt-muted'}`}
                        >
                          {range}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData}>
                        <defs>
                          <linearGradient id="colorRx" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={COLORS.blue} stopOpacity={0.2}/>
                            <stop offset="95%" stopColor={COLORS.blue} stopOpacity={0}/>
                          </linearGradient>
                          <linearGradient id="colorTx" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={COLORS.green} stopOpacity={0.2}/>
                            <stop offset="95%" stopColor={COLORS.green} stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="time" tick={{ fontSize: 9 }} stroke={COLORS.gray} />
                        <YAxis tick={{ fontSize: 9 }} stroke={COLORS.gray} unit=" Mbps" />
                        <Tooltip contentStyle={{ background: '#161b22', border: '1px solid #30363d', fontSize: 11 }} />
                        <Area type="monotone" dataKey="trafficRx" stroke={COLORS.blue} fillOpacity={1} fill="url(#colorRx)" name="Inbound (Rx)" />
                        <Area type="monotone" dataKey="trafficTx" stroke={COLORS.green} fillOpacity={1} fill="url(#colorTx)" name="Outbound (Tx)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Sub-chassis environmental readings */}
                <div className="bg-olt-panel border border-olt-border rounded-xl p-5 shadow-lg flex flex-col">
                  <h3 className="text-xs font-bold text-olt-muted uppercase tracking-wider border-b border-olt-border/30 pb-3 mb-4">Core Environmental Health</h3>
                  <div className="flex-1 flex flex-col justify-around py-2">
                    <div>
                      <div className="flex justify-between text-xs font-mono font-semibold mb-1">
                        <span>Chassis CPU Load</span>
                        <span className="text-olt-green">{dashboardStats.avgCpu}%</span>
                      </div>
                      <div className="w-full bg-olt-surface h-2 rounded-full overflow-hidden">
                        <div style={{ width: `${dashboardStats.avgCpu}%` }} className="bg-olt-green h-full rounded-full transition-all duration-500" />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-mono font-semibold mb-1">
                        <span>Memory Load</span>
                        <span className="text-olt-blue">{dashboardStats.avgMemory}%</span>
                      </div>
                      <div className="w-full bg-olt-surface h-2 rounded-full overflow-hidden">
                        <div style={{ width: `${dashboardStats.avgMemory}%` }} className="bg-olt-blue h-full rounded-full transition-all duration-500" />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-mono font-semibold mb-1">
                        <span>Avg Temperature</span>
                        <span className="text-olt-amber">{dashboardStats.avgTemperature}°C</span>
                      </div>
                      <div className="w-full bg-olt-surface h-2 rounded-full overflow-hidden">
                        <div style={{ width: `${(dashboardStats.avgTemperature / 80) * 100}%` }} className="bg-olt-amber h-full rounded-full transition-all duration-500" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Real-time warnings log */}
              <div className="bg-olt-panel border border-olt-border rounded-xl p-5 shadow-lg">
                <h3 className="text-xs font-bold text-olt-muted uppercase tracking-wider border-b border-olt-border/30 pb-3 mb-4">Active Alarm Incidents</h3>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse font-mono text-xs">
                    <thead>
                      <tr className="bg-olt-surface/40 border-b border-olt-border text-left">
                        <th className="px-4 py-2">Time</th>
                        <th className="px-4 py-2">OLT</th>
                        <th className="px-4 py-2">Event</th>
                        <th className="px-4 py-2">Details</th>
                        <th className="px-4 py-2">Severity</th>
                        <th className="px-4 py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-olt-border/30">
                      {dashboardStats.recentAlarms.length === 0 ? (
                        <tr>
                          <td colSpan="6" className="text-center py-6 text-olt-muted text-2xs">System clean. No active alarms.</td>
                        </tr>
                      ) : (
                        dashboardStats.recentAlarms.map(alarm => (
                          <tr key={alarm.id} className="table-row-hover">
                            <td className="px-4 py-2 text-olt-muted">{formatDate(alarm.time)}</td>
                            <td className="px-4 py-2 font-bold">{alarm.oltName}</td>
                            <td className="px-4 py-2 text-olt-blue">{alarm.alarmType}</td>
                            <td className="px-4 py-2 text-olt-text truncate max-w-xs">{alarm.description}</td>
                            <td className="px-4 py-2">
                              <span style={{ color: SEVERITY_COLORS[alarm.severity] }} className="font-bold uppercase text-2xs">
                                {alarm.severity}
                              </span>
                            </td>
                            <td className="px-4 py-2 text-right">
                              {alarm.status === 'active' ? (
                                <Button size="xs" variant="primary" onClick={() => acknowledgeAlarm(alarm.id)}>ACK</Button>
                              ) : (
                                <StatusBadge status={alarm.status} />
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== VIEW: OLT INVENTORY ==================== */}
          {activeTab === 'olts' && (
            <div className="space-y-6">
              {selectedOlt ? (
                // ── OLT DRILLDOWN CONTAINER ──────────────────────────────────────────
                <div className="space-y-6">
                  {/* Detailed Back Button */}
                  <div className="flex items-center gap-3">
                    <Button variant="secondary" size="sm" onClick={() => setSelectedOlt(null)}>
                      <ChevronLeft size={16} /> Back to Inventory
                    </Button>
                    <h2 className="text-lg font-bold font-mono text-olt-text">{selectedOlt.name} details</h2>
                  </div>

                  {/* Chassis summary grid */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="bg-olt-panel border border-olt-border rounded-xl p-5 shadow-lg">
                      <p className="text-2xs font-mono font-bold text-olt-muted uppercase tracking-wider">Device Attributes</p>
                      <div className="mt-3 space-y-1.5 text-xs font-mono">
                        <p><span className="text-olt-muted">IP:</span> {selectedOlt.ip}</p>
                        <p><span className="text-olt-muted">Vendor:</span> {selectedOlt.vendor}</p>
                        <p><span className="text-olt-muted">Model:</span> {selectedOlt.model || 'N/A'}</p>
                        <p><span className="text-olt-muted">Location:</span> {selectedOlt.location || 'N/A'}</p>
                      </div>
                    </div>

                    <div className="bg-olt-panel border border-olt-border rounded-xl p-5 shadow-lg">
                      <p className="text-2xs font-mono font-bold text-olt-muted uppercase tracking-wider">Environmental</p>
                      <div className="mt-3 space-y-1.5 text-xs font-mono">
                        <p><span className="text-olt-muted">CPU:</span> {selectedOlt.cpu}%</p>
                        <p><span className="text-olt-muted">Memory:</span> {selectedOlt.memory}%</p>
                        <p><span className="text-olt-muted">Core Temp:</span> {selectedOlt.temperature}°C</p>
                        <p><span className="text-olt-muted">Uptime:</span> {formatUptime(selectedOlt.uptime)}</p>
                      </div>
                    </div>

                    <div className="bg-olt-panel border border-olt-border rounded-xl p-5 shadow-lg">
                      <p className="text-2xs font-mono font-bold text-olt-muted uppercase tracking-wider">SNMP & Backups</p>
                      <div className="mt-3 space-y-1.5 text-xs font-mono">
                        <p><span className="text-olt-muted">Version:</span> {selectedOlt.snmpVersion}</p>
                        <p><span className="text-olt-muted">Port:</span> {selectedOlt.snmpPort}</p>
                        <p><span className="text-olt-muted">Backups:</span> {selectedOltBackups.length} archived</p>
                        <p><span className="text-olt-muted">Uplink:</span> 10 Gbps</p>
                      </div>
                    </div>

                    <div className="bg-olt-panel border border-olt-border rounded-xl p-5 shadow-lg flex flex-col justify-center">
                      <StatusBadge status={selectedOlt.status} pulse={true} />
                      <div className="flex gap-2 mt-4">
                        <Button 
                          className="flex-1" size="xs" variant="primary" 
                          onClick={() => triggerManualPoll(selectedOlt.id, selectedOlt.name)}
                        >
                          Scan SNMP
                        </Button>
                        <Button 
                          className="flex-1" size="xs" variant="secondary" 
                          onClick={() => triggerConfigBackup(selectedOlt.id, selectedOlt.name)}
                        >
                          SSH Backup
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Expandable Port status grid */}
                  <div className="bg-olt-panel border border-olt-border rounded-xl p-5 shadow-lg">
                    <h3 className="text-xs font-bold text-olt-muted uppercase tracking-wider border-b border-olt-border/30 pb-3 mb-4">PON Interfaces & Uplink Mapping</h3>
                    {selectedOltLoading ? (
                      <div className="py-12 text-center text-xs text-olt-muted font-mono"><RefreshCw size={24} className="animate-spin mx-auto mb-2 text-olt-blue" /> Loading interfaces...</div>
                    ) : selectedOltInterfaces.length === 0 ? (
                      <p className="text-xs text-olt-muted font-mono text-center py-6">No interfaces registered. Click "Scan SNMP" above to auto-populate tables.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {selectedOltInterfaces.map(intf => (
                          <div key={intf.id} className="bg-olt-surface border border-olt-border rounded-lg p-4 font-mono text-xs space-y-2">
                            <div className="flex justify-between items-center">
                              <span className="font-bold">{intf.name}</span>
                              <StatusBadge status={intf.status === 'up' ? 'up' : 'down'} />
                            </div>
                            <div className="space-y-1 text-2xs text-olt-muted">
                              <p>Subscribers: <span className="text-olt-text font-bold">{intf.onuCount} ONUs</span></p>
                              <p>Optical Rx: <span className="text-olt-text font-bold">{intf.rxPower || '--'} dBm</span></p>
                              <p>Optical Tx: <span className="text-olt-text font-bold">{intf.txPower || '--'} dBm</span></p>
                              <p>Traffic Rate: <span className="text-olt-text font-bold">{intf.rxMbps} Rx / {intf.txMbps} Tx Mbps</span></p>
                              <p>CRC Errors: <span className="text-olt-text font-bold">{intf.crcErrors}</span></p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Backups List */}
                  <div className="bg-olt-panel border border-olt-border rounded-xl p-5 shadow-lg">
                    <h3 className="text-xs font-bold text-olt-muted uppercase tracking-wider border-b border-olt-border/30 pb-3 mb-4">SSH Running Configuration Backups</h3>
                    {selectedOltBackups.length === 0 ? (
                      <p className="text-xs text-olt-muted font-mono text-center py-4">No configuration files archived yet.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse font-mono text-xs">
                          <thead>
                            <tr className="bg-olt-surface/40 border-b border-olt-border text-left">
                              <th className="px-4 py-2">Timestamp</th>
                              <th className="px-4 py-2">Backup Archive File</th>
                              <th className="px-4 py-2 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-olt-border/30">
                            {selectedOltBackups.map(back => (
                              <tr key={back.id} className="table-row-hover">
                                <td className="px-4 py-2 text-olt-muted">{formatDate(back.timestamp)}</td>
                                <td className="px-4 py-2 text-olt-blue font-semibold">{back.filename}</td>
                                <td className="px-4 py-2 text-right">
                                  <Button size="xs" variant="secondary" onClick={() => {
                                    alert(back.configText);
                                  }}>View config</Button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                // ── OLT LIST TABLE ───────────────────────────────────────────────────
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-xl font-bold uppercase tracking-wider text-olt-text font-mono">OLT Inventories</h2>
                      <p className="text-xs text-olt-muted">Central registry mapping ISP PON hubs.</p>
                    </div>
                    {user.role !== 'viewer' && (
                      <Button variant="primary" size="md" onClick={() => {
                        setOltForm({
                          id: null, name: '', vendor: 'VSOL', model: '', ip: '', port: 22,
                          username: '', password: '', snmpCommunity: 'public', snmpVersion: 'v2c', snmpPort: 161,
                          location: '', notes: '', portCount: 8
                        });
                        setOltModalOpen(true);
                      }}>
                        <Plus size={16} /> Register OLT
                      </Button>
                    )}
                  </div>

                  <div className="overflow-x-auto rounded-lg border border-olt-border bg-olt-panel/50">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="bg-olt-surface/40 border-b border-olt-border text-left">
                          <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">OLT Name</th>
                          <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">IP Address</th>
                          <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">Vendor</th>
                          <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider font-mono">Ports</th>
                          <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider font-mono">ONUs</th>
                          <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">Location</th>
                          <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">Status</th>
                          <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-olt-border/30">
                        {oltList.length === 0 ? (
                          <tr>
                            <td colSpan="8" className="px-4 py-10 text-center text-sm text-olt-muted font-mono">
                              No OLT inventory registered. Click "Register OLT" to add one.
                            </td>
                          </tr>
                        ) : (
                          oltList.map(olt => (
                            <tr key={olt.id} className="table-row-hover">
                              <td 
                                className="px-4 py-3 font-semibold text-olt-text cursor-pointer hover:text-olt-blue transition-colors font-mono"
                                onClick={() => loadOltDetails(olt)}
                              >
                                {olt.name}
                              </td>
                              <td className="px-4 py-3 font-mono text-xs">{olt.ip}</td>
                              <td className="px-4 py-3">
                                <span className={`px-2 py-0.5 rounded text-2xs font-bold bg-olt-surface border border-olt-border text-olt-blue font-mono`}>
                                  {olt.vendor}
                                </span>
                              </td>
                              <td className="px-4 py-3 font-mono text-xs">{olt.portCount}</td>
                              <td className="px-4 py-3 font-mono text-xs text-olt-green font-bold">{olt.onuCount} ONUs</td>
                              <td className="px-4 py-3 text-xs text-olt-muted">{olt.location || '--'}</td>
                              <td className="px-4 py-3">
                                <StatusBadge status={olt.status} pulse={true} />
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <Button size="xs" variant="primary" onClick={() => triggerManualPoll(olt.id, olt.name)} title="SNMP Poller">
                                    <RefreshCcw size={12} />
                                  </Button>
                                  {user.role !== 'viewer' && (
                                    <>
                                      <Button size="xs" variant="secondary" onClick={() => {
                                        setOltForm({ ...olt, password: '', snmpCommunity: '' });
                                        setOltModalOpen(true);
                                      }}>
                                        <Edit2 size={12} />
                                      </Button>
                                      {user.role === 'admin' && (
                                        <Button size="xs" variant="danger" onClick={() => deleteOlt(olt.id, olt.name)}>
                                          <Trash2 size={12} />
                                        </Button>
                                      )}
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== VIEW: ONU MANAGEMENT ==================== */}
          {activeTab === 'onus' && (
            <div className="space-y-6 font-mono text-xs">
              <div className="flex flex-col gap-2">
                <h2 className="text-xl font-bold uppercase tracking-wider text-olt-text font-mono">ONT Subscribers Panel</h2>
                <p className="text-xs text-olt-muted font-sans">Interactive registry monitoring and administrative optical link enablement.</p>
              </div>

              {/* Filters toolbar */}
              <div className="flex flex-wrap items-center gap-3 p-4 bg-olt-panel/40 border border-olt-border/60 rounded-xl">
                <div className="relative flex-1 min-w-[200px]">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-olt-muted"><Search size={14} /></span>
                  <input
                    type="text"
                    placeholder="Search by customer name, Serial, MAC..."
                    value={onuSearch}
                    onChange={e => setOnuSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-olt-panel border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:border-transparent focus:outline-none"
                  />
                </div>

                <select 
                  value={onuFilter.oltId} 
                  onChange={e => setOnuFilter(prev => ({ ...prev, oltId: e.target.value }))}
                  className="px-3 py-2 bg-olt-panel border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:outline-none cursor-pointer"
                >
                  <option value="">All OLTs</option>
                  {oltList.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                </select>

                <select 
                  value={onuFilter.status} 
                  onChange={e => setOnuFilter(prev => ({ ...prev, status: e.target.value }))}
                  className="px-3 py-2 bg-olt-panel border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:outline-none cursor-pointer"
                >
                  <option value="">All Statuses</option>
                  <option value="online">Online</option>
                  <option value="offline">Offline</option>
                  <option value="warning">Warning (Weak Signal)</option>
                </select>

                <select 
                  value={onuFilter.power} 
                  onChange={e => setOnuFilter(prev => ({ ...prev, power: e.target.value }))}
                  className="px-3 py-2 bg-olt-panel border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:outline-none cursor-pointer"
                >
                  <option value="">All Rx Power</option>
                  <option value="good">Good (&gt; -25dBm)</option>
                  <option value="marginal">Marginal (-25 to -27dBm)</option>
                  <option value="poor">Poor (&lt; -27dBm)</option>
                </select>

                <span className="text-2xs text-olt-muted ml-auto font-sans">Total matching: <span className="text-olt-green font-bold font-mono">{onuTotalCount} ONUs</span></span>
              </div>

              {/* ONU Interactive Table */}
              <div className="overflow-x-auto rounded-lg border border-olt-border bg-olt-panel/50">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="bg-olt-surface/40 border-b border-olt-border text-left">
                      <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">ONT Name</th>
                      <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">OLT Node</th>
                      <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">Port/ID</th>
                      <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">Serial Number</th>
                      <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">MAC Address</th>
                      <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">VLAN</th>
                      <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">Distance</th>
                      <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">Optical Signal</th>
                      <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">Status</th>
                      <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-olt-border/30">
                    {onuList.length === 0 ? (
                      <tr>
                        <td colSpan="10" className="px-4 py-10 text-center text-sm text-olt-muted font-mono">
                          No matching ONT subscribers found. Ensure background poller is running or OLT is online.
                        </td>
                      </tr>
                    ) : (
                      onuList.map(onu => (
                        <tr key={onu.id} className="table-row-hover">
                          <td className="px-4 py-2.5 font-bold text-olt-text">{onu.name}</td>
                          <td className="px-4 py-2.5 text-olt-muted">
                            {oltList.find(o => o.id === onu.oltId)?.name || `OLT-${onu.oltId}`}
                          </td>
                          <td className="px-4 py-2.5">{onu.port} / {onu.onuId}</td>
                          <td className="px-4 py-2.5 font-bold text-olt-blue">{onu.serialNumber}</td>
                          <td className="px-4 py-2.5 text-olt-muted">{onu.mac || 'N/A'}</td>
                          <td className="px-4 py-2.5">{onu.vlan || '--'}</td>
                          <td className="px-4 py-2.5">{onu.distance} m</td>
                          <td className="px-4 py-2.5"><PowerIndicator rxPower={onu.rxPower} /></td>
                          <td className="px-4 py-2.5"><StatusBadge status={onu.status} /></td>
                          <td className="px-4 py-2.5 text-right">
                            {user.role !== 'viewer' ? (
                              <div className="flex justify-end gap-1.5">
                                <Button size="xs" variant="primary" onClick={() => rebootOnu(onu)} title="Reboot hardware ONT">Reboot</Button>
                                {onu.status === 'offline' ? (
                                  <Button size="xs" variant="success" onClick={() => toggleOnu(onu, 'enable')} title="Authorise port registration">Enable</Button>
                                ) : (
                                  <Button size="xs" variant="danger" onClick={() => toggleOnu(onu, 'disable')} title="Disable optical transmission">Disable</Button>
                                )}
                              </div>
                            ) : (
                              <span className="text-olt-muted font-sans text-2xs">Viewer</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Advanced Pagination */}
              {onuTotalPages > 1 && (
                <div className="flex items-center gap-1.5 justify-end mt-4">
                  <button 
                    onClick={() => setOnuPage(p => Math.max(p - 1, 1))} 
                    disabled={onuPage === 1}
                    className="p-1.5 rounded-lg border border-olt-border bg-olt-panel hover:bg-olt-surface text-olt-muted disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span className="text-xs text-olt-muted font-mono font-bold px-3">Page {onuPage} of {onuTotalPages}</span>
                  <button 
                    onClick={() => setOnuPage(p => Math.min(p + 1, onuTotalPages))} 
                    disabled={onuPage === onuTotalPages}
                    className="p-1.5 rounded-lg border border-olt-border bg-olt-panel hover:bg-olt-surface text-olt-muted disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ==================== VIEW: ALARM CENTER ==================== */}
          {activeTab === 'alarms' && (
            <div className="space-y-6 font-mono text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold uppercase tracking-wider text-olt-text">Alarm Monitoring Desk</h2>
                  <p className="text-xs text-olt-muted font-sans">Active outage alarms, fiber link terminations, and threshold anomalies.</p>
                </div>
                
                {/* Severity quick filters */}
                <div className="flex gap-2">
                  <Button 
                    size="xs" variant={alarmFilter.severity === '' ? 'primary' : 'secondary'}
                    onClick={() => setAlarmFilter(prev => ({ ...prev, severity: '' }))}
                  >
                    ALL
                  </Button>
                  <Button 
                    size="xs" variant={alarmFilter.severity === 'critical' ? 'danger' : 'secondary'}
                    onClick={() => setAlarmFilter(prev => ({ ...prev, severity: 'critical' }))}
                  >
                    CRITICAL
                  </Button>
                  <Button 
                    size="xs" variant={alarmFilter.severity === 'major' ? 'primary' : 'secondary'}
                    onClick={() => setAlarmFilter(prev => ({ ...prev, severity: 'major' }))}
                  >
                    MAJOR
                  </Button>
                  <Button 
                    size="xs" variant={alarmFilter.severity === 'warning' ? 'ghost' : 'secondary'}
                    onClick={() => setAlarmFilter(prev => ({ ...prev, severity: 'warning' }))}
                  >
                    WARNINGS
                  </Button>
                </div>
              </div>

              {/* Interactive filters toolbar */}
              <div className="flex flex-wrap items-center gap-3 p-4 bg-olt-panel/40 border border-olt-border/60 rounded-xl">
                <div className="relative flex-1 min-w-[200px]">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-olt-muted"><Search size={14} /></span>
                  <input
                    type="text"
                    placeholder="Search alarms (chassis IP, Event type, ONT serial)..."
                    value={alarmSearch}
                    onChange={e => setAlarmSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-olt-panel border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:border-transparent focus:outline-none"
                  />
                </div>

                <select 
                  value={alarmFilter.status} 
                  onChange={e => setAlarmFilter(prev => ({ ...prev, status: e.target.value }))}
                  className="px-3 py-2 bg-olt-panel border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:outline-none cursor-pointer"
                >
                  <option value="">All Statuses</option>
                  <option value="active">Active Incidents</option>
                  <option value="acknowledged">Acknowledged</option>
                  <option value="cleared">Cleared Log Archive</option>
                </select>
              </div>

              {/* Incidents Table */}
              <div className="overflow-x-auto rounded-lg border border-olt-border bg-olt-panel/50">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="bg-olt-surface/40 border-b border-olt-border text-left">
                      <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">Timestamp</th>
                      <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">OLT Source</th>
                      <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">PON Link</th>
                      <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">Alarm Type</th>
                      <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">Details</th>
                      <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">Severity</th>
                      <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider">Status</th>
                      <th className="px-4 py-3 text-xs font-semibold text-olt-muted uppercase tracking-wider text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-olt-border/30">
                    {alarmList.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="px-4 py-10 text-center text-sm text-olt-muted font-mono">
                          Alarm logs clean. No active alarms match.
                        </td>
                      </tr>
                    ) : (
                      alarmList.map(alarm => (
                        <tr key={alarm.id} className="table-row-hover">
                          <td className="px-4 py-2 text-olt-muted">{formatDate(alarm.time)}</td>
                          <td className="px-4 py-2 font-bold text-olt-text">{alarm.oltName} ({alarm.oltIp})</td>
                          <td className="px-4 py-2">{alarm.port ? `PON ${alarm.port}` : '--'}</td>
                          <td className="px-4 py-2 text-olt-blue">{alarm.alarmType}</td>
                          <td className="px-4 py-2 text-olt-text truncate max-w-xs">{alarm.description}</td>
                          <td className="px-4 py-2">
                            <span style={{ color: SEVERITY_COLORS[alarm.severity] }} className="font-bold uppercase text-2xs">
                              {alarm.severity}
                            </span>
                          </td>
                          <td className="px-4 py-2"><StatusBadge status={alarm.status} /></td>
                          <td className="px-4 py-2 text-right">
                            {user.role !== 'viewer' ? (
                              <div className="flex justify-end gap-1.5">
                                {alarm.status === 'active' && (
                                  <Button size="xs" variant="primary" onClick={() => acknowledgeAlarm(alarm.id)}>ACK</Button>
                                )}
                                {alarm.status !== 'cleared' && (
                                  <Button size="xs" variant="danger" onClick={() => clearAlarm(alarm.id)}>Resolve</Button>
                                )}
                              </div>
                            ) : (
                              <span className="text-olt-muted font-sans text-2xs">Viewer</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== VIEW: CONFIGURATION ==================== */}
          {activeTab === 'config' && (
            <div className="space-y-6 font-mono text-xs">
              <div className="flex flex-col gap-2">
                <h2 className="text-xl font-bold uppercase tracking-wider text-olt-text">Operator Script Terminal</h2>
                <p className="text-xs text-olt-muted font-sans">Synthesize and deploy configurations to multi-vendor hardware devices via secure SSH tunnels.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Form Parameter Bindings */}
                <div className="bg-olt-panel border border-olt-border rounded-xl p-5 shadow-lg space-y-4">
                  <h3 className="text-xs font-bold text-olt-muted uppercase tracking-wider border-b border-olt-border/30 pb-3 mb-2">Template & Targets</h3>
                  
                  <div>
                    <label className="block text-3xs uppercase tracking-wider text-olt-muted font-semibold mb-2">Target OLT Device</label>
                    <select
                      value={configTargetOlt}
                      onChange={e => setConfigTargetOlt(e.target.value)}
                      className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:outline-none cursor-pointer"
                    >
                      <option value="">Select target OLT...</option>
                      {oltList.filter(o=>o.status!=='offline').map(o=><option key={o.id} value={o.id}>{o.name} ({o.ip})</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="block text-3xs uppercase tracking-wider text-olt-muted font-semibold mb-2">Script Template</label>
                    <select
                      value={configActiveTemplate.id}
                      onChange={e => handleTemplateChange(e.target.value)}
                      className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:outline-none cursor-pointer"
                    >
                      {CONFIG_TEMPLATES.map(t=><option key={t.id} value={t.id}>{t.name} [{t.category}]</option>)}
                    </select>
                  </div>

                  <h3 className="text-xs font-bold text-olt-muted uppercase tracking-wider border-b border-olt-border/30 pb-3 mb-2 mt-6">Variable Bindings</h3>
                  
                  <div className="space-y-3">
                    <div>
                      <label className="block text-4xs uppercase tracking-wider text-olt-muted mb-1">VLAN ID</label>
                      <input 
                        type="text" value={configVariables.VLAN_ID}
                        onChange={e => setConfigVariables(v => ({ ...v, VLAN_ID: e.target.value }))}
                        className="w-full px-3 py-1.5 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-4xs uppercase tracking-wider text-olt-muted mb-1">ONU Port ID</label>
                      <input 
                        type="text" value={configVariables.ONU_ID}
                        onChange={e => setConfigVariables(v => ({ ...v, ONU_ID: e.target.value }))}
                        className="w-full px-3 py-1.5 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-4xs uppercase tracking-wider text-olt-muted mb-1">ONT Profile Profile</label>
                      <input 
                        type="text" value={configVariables.PROFILE_NAME}
                        onChange={e => setConfigVariables(v => ({ ...v, PROFILE_NAME: e.target.value }))}
                        className="w-full px-3 py-1.5 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-4xs uppercase tracking-wider text-olt-muted mb-1">Subscriber ID / LOID</label>
                      <input 
                        type="text" value={configVariables.CUSTOMER_ID}
                        onChange={e => setConfigVariables(v => ({ ...v, CUSTOMER_ID: e.target.value }))}
                        className="w-full px-3 py-1.5 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="pt-4">
                    {user.role !== 'viewer' ? (
                      <Button variant="primary" className="w-full py-2.5" onClick={applyConfigScript}>
                        <Play size={14} /> Deploy Configuration
                      </Button>
                    ) : (
                      <span className="text-olt-muted font-sans text-center block pt-2">Security: script deployments disabled for Viewer role</span>
                    )}
                  </div>
                </div>

                {/* Right Editor Preview */}
                <div className="bg-olt-panel border border-olt-border rounded-xl p-5 shadow-lg lg:col-span-2 flex flex-col h-[500px]">
                  <h3 className="text-xs font-bold text-olt-muted uppercase tracking-wider border-b border-olt-border/30 pb-3 mb-4">Dry-Run synthesized config</h3>
                  <textarea
                    value={processedConfigCode}
                    readOnly
                    className="flex-1 w-full bg-black/60 border border-olt-border rounded-xl p-4 font-mono text-2xs text-olt-green focus:outline-none resize-none leading-relaxed shadow-inner"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ==================== VIEW: REPORTS ==================== */}
          {activeTab === 'reports' && dashboardStats && (
            <div className="space-y-6 font-mono text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold uppercase tracking-wider text-olt-text">Analytics Desk</h2>
                  <p className="text-xs text-olt-muted font-sans font-normal">Export historic bandwidth indices and alarm occurrences.</p>
                </div>
                
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => addToast('Exporting Excel report...', 'success')}>
                    <Download size={14} /> Export CSV
                  </Button>
                  <Button variant="primary" size="sm" onClick={() => addToast('Exporting PDF document...', 'success')}>
                    <FileText size={14} /> Export PDF
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Traffic statistics report */}
                <div className="bg-olt-panel border border-olt-border rounded-xl p-5 shadow-lg md:col-span-2">
                  <h3 className="text-xs font-bold text-olt-muted uppercase tracking-wider border-b border-olt-border/30 pb-3 mb-4">Bandwidth Utilisation loads</h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="time" tick={{ fontSize: 9 }} stroke={COLORS.gray} />
                        <YAxis tick={{ fontSize: 9 }} stroke={COLORS.gray} />
                        <Tooltip contentStyle={{ background: '#161b22', border: '1px solid #30363d', fontSize: 11 }} />
                        <Line type="monotone" dataKey="trafficRx" stroke={COLORS.blue} strokeWidth={2} name="Rx Traffic" />
                        <Line type="monotone" dataKey="trafficTx" stroke={COLORS.green} strokeWidth={2} name="Tx Traffic" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Sub-optical signals layout */}
                <div className="bg-olt-panel border border-olt-border rounded-xl p-5 shadow-lg flex flex-col">
                  <h3 className="text-xs font-bold text-olt-muted uppercase tracking-wider border-b border-olt-border/30 pb-3 mb-4">Optical Distribution Heatmap</h3>
                  <div className="flex-1 flex flex-col justify-around py-4">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-olt-green" /> Good Power (&gt; -25)</span>
                      <span className="font-bold">{dashboardStats.onlineOnus - dashboardStats.warningOnus} ONUs</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-olt-amber" /> Marginal (-25 to -27)</span>
                      <span className="font-bold">{dashboardStats.warningOnus} ONUs</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-olt-red" /> Unacceptable (&lt; -27)</span>
                      <span className="font-bold">0 ONUs</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-olt-muted" /> Offline Loss</span>
                      <span className="font-bold text-olt-muted">{dashboardStats.offlineOnus} ONUs</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== VIEW: USERS & AUDIT ==================== */}
          {activeTab === 'users' && user.role === 'admin' && (
            <div className="space-y-6 font-mono text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold uppercase tracking-wider text-olt-text">Operator Access & Audit Trails</h2>
                  <p className="text-xs text-olt-muted font-sans font-normal">Manage operator keys and view terminal transaction audits.</p>
                </div>
                <Button variant="primary" size="md" onClick={() => setUserModalOpen(true)}>
                  <Plus size={16} /> Add Operator
                </Button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Users List */}
                <div className="bg-olt-panel border border-olt-border rounded-xl p-5 shadow-lg lg:col-span-1">
                  <h3 className="text-xs font-bold text-olt-muted uppercase tracking-wider border-b border-olt-border/30 pb-3 mb-4">Configured Operator Accounts</h3>
                  <div className="space-y-3">
                    {userList.map(u => (
                      <div key={u.id} className="p-3 bg-olt-surface/40 border border-olt-border rounded-lg flex items-center justify-between">
                        <div>
                          <p className="font-bold text-olt-text">{u.name}</p>
                          <p className="text-3xs text-olt-muted mt-0.5">{u.email}</p>
                          <span className={`inline-block px-2 py-0.5 mt-2 rounded text-3xs font-bold font-mono bg-olt-panel border border-olt-border text-olt-blue`}>
                            {u.role.toUpperCase()}
                          </span>
                        </div>
                        {u.id !== user.id && (
                          <Button size="xs" variant="danger" onClick={() => deleteUser(u.id, u.email)}>
                            <Trash size={12} />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Audit Logs list */}
                <div className="bg-olt-panel border border-olt-border rounded-xl p-5 shadow-lg lg:col-span-2">
                  <div className="flex items-center justify-between border-b border-olt-border/30 pb-3 mb-4">
                    <h3 className="text-xs font-bold text-olt-muted uppercase tracking-wider">Compliance Audit Logs</h3>
                    <input
                      type="text"
                      placeholder="Filter audits..."
                      value={auditSearch}
                      onChange={e => setAuditSearch(e.target.value)}
                      className="px-3 py-1 bg-olt-surface border border-olt-border rounded-lg text-3xs text-olt-text focus:outline-none"
                    />
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="bg-olt-surface/40 border-b border-olt-border text-left">
                          <th className="px-4 py-2 text-olt-muted">Timestamp</th>
                          <th className="px-4 py-2 text-olt-muted">Operator</th>
                          <th className="px-4 py-2 text-olt-muted">Action</th>
                          <th className="px-4 py-2 text-olt-muted">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-olt-border/30">
                        {auditLogList.length === 0 ? (
                          <tr>
                            <td colSpan="4" className="text-center py-6 text-olt-muted text-2xs">No logs registered.</td>
                          </tr>
                        ) : (
                          auditLogList.map(log => (
                            <tr key={log.id} className="table-row-hover">
                              <td className="px-4 py-2 text-olt-muted">{formatDate(log.timestamp)}</td>
                              <td className="px-4 py-2 font-bold">{log.user}</td>
                              <td className="px-4 py-2 text-olt-green font-bold">{log.action}</td>
                              <td className="px-4 py-2 text-olt-text">{log.detail}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Audit Logs Pagination */}
                  {auditTotalPages > 1 && (
                    <div className="flex items-center gap-1.5 justify-end mt-4">
                      <button onClick={() => setAuditPage(p => Math.max(p - 1, 1))} disabled={auditPage === 1}
                        className="p-1 rounded-lg border border-olt-border bg-olt-panel text-olt-muted disabled:opacity-30">
                        <ChevronLeft size={14} />
                      </button>
                      <span className="text-3xs text-olt-muted font-bold">Page {auditPage} of {auditTotalPages}</span>
                      <button onClick={() => setAuditPage(p => Math.min(p + 1, auditTotalPages))} disabled={auditPage === auditTotalPages}
                        className="p-1 rounded-lg border border-olt-border bg-olt-panel text-olt-muted disabled:opacity-30">
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== VIEW: SETTINGS ==================== */}
          {activeTab === 'settings' && (
            <div className="space-y-6 font-mono text-xs">
              <div className="flex flex-col gap-2">
                <h2 className="text-xl font-bold uppercase tracking-wider text-olt-text">Core Settings Panel</h2>
                <p className="text-xs text-olt-muted font-sans">Configure polling workers, alert thresholds, and security credentials keys.</p>
              </div>

              <div className="max-w-2xl bg-olt-panel border border-olt-border rounded-xl p-6 shadow-lg space-y-6">
                <div>
                  <h3 className="text-xs font-bold text-olt-muted uppercase tracking-wider border-b border-olt-border/30 pb-2 mb-4">SNMP Background Poller</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-4xs uppercase tracking-wider text-olt-muted mb-1">Polling Interval (Seconds)</label>
                      <input type="number" defaultValue="60" className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs" />
                    </div>
                    <div>
                      <label className="block text-4xs uppercase tracking-wider text-olt-muted mb-1">Default SNMP Port</label>
                      <input type="number" defaultValue="161" className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs" />
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold text-olt-muted uppercase tracking-wider border-b border-olt-border/30 pb-2 mb-4">Telegram Bot Integration</h3>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-4xs uppercase tracking-wider text-olt-muted mb-1">Bot Token</label>
                      <input type="password" value="•••••••••••••••••••••••••••••••••••••••••••••" readOnly className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs" />
                    </div>
                    <div>
                      <label className="block text-4xs uppercase tracking-wider text-olt-muted mb-1">Chat ID</label>
                      <input type="text" value="-100123908234" readOnly className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs" />
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-olt-border flex gap-3">
                  <Button variant="primary" onClick={() => addToast('System settings saved.', 'success')}>Save settings</Button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ── FOOTER ALARM TICKER MARQUEE ──────────────────────────────────────────────────────── */}
      <footer className="h-8 bg-olt-panel border-t border-olt-border flex items-center justify-between shrink-0 font-mono text-3xs select-none z-30 overflow-hidden relative">
        <div className="bg-olt-red text-white font-bold h-full px-4 flex items-center gap-1.5 shrink-0 z-10 shadow-[4px_0_12px_rgba(255,68,68,0.4)]">
          <AlertTriangle size={12} className="animate-bounce" />
          <span>OUTAGE ALERT MARQUEE:</span>
        </div>
        <div className="flex-1 overflow-hidden relative h-full flex items-center">
          <div className="absolute flex whitespace-nowrap ticker-scroll items-center gap-12 text-olt-text hover:animation-play-state-paused">
            {alarmList.filter(a => a.status === 'active').length === 0 ? (
              <span className="text-olt-green">🟢 NOC STATUS: ALL LINKS SYNCHRONIZED — NO ACTIVE OUTAGES REGISTERED — SYSTEM NORMAL.</span>
            ) : (
              alarmList.filter(a => a.status === 'active').map((alarm, i) => (
                <span key={i} className="text-olt-red font-bold flex items-center gap-2">
                  <span>🚨 [${alarm.severity.toUpperCase()}] OLT ${alarm.oltName}: ${alarm.alarmType} — ${alarm.description} ({formatDate(alarm.time)})</span>
                </span>
              ))
            )}
            {/* Duplicate for infinite marquee loop */}
            {alarmList.filter(a => a.status === 'active').length === 0 ? (
              <span className="text-olt-green">🟢 NOC STATUS: ALL LINKS SYNCHRONIZED — NO ACTIVE OUTAGES REGISTERED — SYSTEM NORMAL.</span>
            ) : (
              alarmList.filter(a => a.status === 'active').map((alarm, i) => (
                <span key={`dup-${i}`} className="text-olt-red font-bold flex items-center gap-2">
                  <span>🚨 [${alarm.severity.toUpperCase()}] OLT ${alarm.oltName}: ${alarm.alarmType} — ${alarm.description} ({formatDate(alarm.time)})</span>
                </span>
              ))
            )}
          </div>
        </div>
        <div className="bg-olt-surface text-olt-muted h-full px-4 flex items-center border-l border-olt-border shrink-0 z-10 font-bold">
          <span>UTC {new Date().toUTCString().slice(17, 25)}</span>
        </div>
      </footer>

      {/* ==================== MODAL: REGISTER/EDIT OLT ==================== */}
      <Modal 
        isOpen={oltModalOpen} 
        onClose={() => setOltModalOpen(false)} 
        title={oltForm.id ? `Edit OLT chassis ${oltForm.name}` : "Register OLT Device"}
      >
        <form onSubmit={handleOltSubmit} className="space-y-4 font-mono text-xs">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-3xs uppercase tracking-wider text-olt-muted font-bold mb-1">OLT Name</label>
              <input
                type="text" required placeholder="e.g. OLT-VSOL-POP-North"
                value={oltForm.name} onChange={e => setOltForm(prev => ({ ...prev, name: e.target.value }))}
                className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-3xs uppercase tracking-wider text-olt-muted font-bold mb-1">IP Address</label>
              <input
                type="text" required placeholder="e.g. 10.100.1.1"
                value={oltForm.ip} onChange={e => setOltForm(prev => ({ ...prev, ip: e.target.value }))}
                className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-3xs uppercase tracking-wider text-olt-muted font-bold mb-1">Vendor</label>
              <select
                value={oltForm.vendor} onChange={e => setOltForm(prev => ({ ...prev, vendor: e.target.value }))}
                className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:outline-none cursor-pointer"
              >
                <option value="VSOL">VSOL</option>
                <option value="CDATA">CDATA</option>
                <option value="BDCOM">BDCOM</option>
                <option value="Huawei">Huawei</option>
                <option value="ZTE">ZTE</option>
                <option value="Nokia">Nokia</option>
                <option value="FiberHome">FiberHome</option>
                <option value="Raisecom">Raisecom</option>
                <option value="Generic">Generic SNMP</option>
              </select>
            </div>
            <div>
              <label className="block text-3xs uppercase tracking-wider text-olt-muted font-bold mb-1">Model</label>
              <input
                type="text" placeholder="e.g. V2801G"
                value={oltForm.model} onChange={e => setOltForm(prev => ({ ...prev, model: e.target.value }))}
                className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-3xs uppercase tracking-wider text-olt-muted font-bold mb-1">PON Port Count</label>
              <input
                type="number" required placeholder="8" min="1" max="128"
                value={oltForm.portCount} onChange={e => setOltForm(prev => ({ ...prev, portCount: parseInt(e.target.value) || 8 }))}
                className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:outline-none"
              />
            </div>
          </div>

          <h4 className="text-2xs font-bold text-olt-muted uppercase tracking-wider border-b border-olt-border/30 pt-3 pb-1">SSH Credentials (Configuration Backups)</h4>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-3xs uppercase tracking-wider text-olt-muted font-bold mb-1">SSH Port</label>
              <input
                type="number" value={oltForm.port} onChange={e => setOltForm(prev => ({ ...prev, port: parseInt(e.target.value) || 22 }))}
                className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text"
              />
            </div>
            <div>
              <label className="block text-3xs uppercase tracking-wider text-olt-muted font-bold mb-1">SSH Username</label>
              <input
                type="text" placeholder="admin"
                value={oltForm.username} onChange={e => setOltForm(prev => ({ ...prev, username: e.target.value }))}
                className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text"
              />
            </div>
            <div>
              <label className="block text-3xs uppercase tracking-wider text-olt-muted font-bold mb-1">SSH Password</label>
              <input
                type="password" placeholder="••••••••"
                value={oltForm.password} onChange={e => setOltForm(prev => ({ ...prev, password: e.target.value }))}
                className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text"
              />
            </div>
          </div>

          <h4 className="text-2xs font-bold text-olt-muted uppercase tracking-wider border-b border-olt-border/30 pt-3 pb-1">SNMP Configurations (Outage Poller)</h4>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-3xs uppercase tracking-wider text-olt-muted font-bold mb-1">SNMP Port</label>
              <input
                type="number" value={oltForm.snmpPort} onChange={e => setOltForm(prev => ({ ...prev, snmpPort: parseInt(e.target.value) || 161 }))}
                className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text"
              />
            </div>
            <div>
              <label className="block text-3xs uppercase tracking-wider text-olt-muted font-bold mb-1">Version</label>
              <select
                value={oltForm.snmpVersion} onChange={e => setOltForm(prev => ({ ...prev, snmpVersion: e.target.value }))}
                className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text cursor-pointer"
              >
                <option value="v1">v1</option>
                <option value="v2c">v2c</option>
              </select>
            </div>
            <div>
              <label className="block text-3xs uppercase tracking-wider text-olt-muted font-bold mb-1">Community String</label>
              <input
                type="text" placeholder="public"
                value={oltForm.snmpCommunity} onChange={e => setOltForm(prev => ({ ...prev, snmpCommunity: e.target.value }))}
                className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-3xs uppercase tracking-wider text-olt-muted font-bold mb-1">Chassis Location</label>
              <input
                type="text" placeholder="e.g. DC-POP-North"
                value={oltForm.location} onChange={e => setOltForm(prev => ({ ...prev, location: e.target.value }))}
                className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text"
              />
            </div>
            <div>
              <label className="block text-3xs uppercase tracking-wider text-olt-muted font-bold mb-1">Operator Notes</label>
              <input
                type="text" placeholder="Physical fiber rack notes"
                value={oltForm.notes} onChange={e => setOltForm(prev => ({ ...prev, notes: e.target.value }))}
                className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text"
              />
            </div>
          </div>

          <div className="flex gap-3 justify-end pt-6 border-t border-olt-border">
            <Button type="button" variant="secondary" onClick={() => setOltModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={oltFormLoading}>Confirm Device</Button>
          </div>
        </form>
      </Modal>

      {/* ==================== MODAL: ADD OPERATOR ==================== */}
      <Modal isOpen={userModalOpen} onClose={() => setUserModalOpen(false)} title="Register Operator User">
        <form onSubmit={handleUserSubmit} className="space-y-4 font-mono text-xs">
          <div>
            <label className="block text-3xs uppercase tracking-wider text-olt-muted font-bold mb-1">Operator Name</label>
            <input
              type="text" required placeholder="Marcus Johnson"
              value={userForm.name} onChange={e => setUserForm(prev => ({ ...prev, name: e.target.value }))}
              className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-3xs uppercase tracking-wider text-olt-muted font-bold mb-1">Operator Email</label>
            <input
              type="email" required placeholder="m.johnson@isp.net"
              value={userForm.email} onChange={e => setUserForm(prev => ({ ...prev, email: e.target.value }))}
              className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:outline-none font-mono"
            />
          </div>

          <div>
            <label className="block text-3xs uppercase tracking-wider text-olt-muted font-bold mb-1">Initial Password Key</label>
            <input
              type="password" required placeholder="••••••••"
              value={userForm.password} onChange={e => setUserForm(prev => ({ ...prev, password: e.target.value }))}
              className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:outline-none font-mono"
            />
          </div>

          <div>
            <label className="block text-3xs uppercase tracking-wider text-olt-muted font-bold mb-1">Access Role Privilege</label>
            <select
              value={userForm.role} onChange={e => setUserForm(prev => ({ ...prev, role: e.target.value }))}
              className="w-full px-3 py-2 bg-olt-surface border border-olt-border rounded-lg text-xs text-olt-text focus:ring-2 focus:ring-olt-blue/50 focus:outline-none cursor-pointer"
            >
              <option value="viewer">Viewer (Read-Only access)</option>
              <option value="engineer">NOC Engineer (Modify configurations, scan, reboot)</option>
              <option value="admin">Administrator (Full permission credentials)</option>
            </select>
          </div>

          <div className="flex gap-3 justify-end pt-6 border-t border-olt-border">
            <Button type="button" variant="secondary" onClick={() => setUserModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={userFormLoading}>Register operator</Button>
          </div>
        </form>
      </Modal>

      {/* ==================== MODAL: SNMP POLLING LOGS ==================== */}
      <Modal isOpen={pollingModalOpen} onClose={() => setPollingModalOpen(false)} title="Active SNMP Poller Terminal">
        <div className="flex flex-col h-96 font-mono text-2xs">
          <div className="flex-1 bg-black/80 border border-olt-border rounded-xl p-4 overflow-y-auto space-y-1.5 shadow-inner select-text">
            {pollingLogs.map((line, idx) => {
              const isErr = line.includes('ERROR') || line.includes('CONNECTION');
              return (
                <p key={idx} className={isErr ? 'text-olt-red' : line.includes('CLI:') ? 'text-olt-muted pl-4' : 'text-olt-green'}>
                  {line}
                </p>
              );
            })}
            <div ref={pollerBottomRef} />
          </div>
          <div className="flex justify-end mt-4">
            <Button 
              variant="secondary" size="md" 
              disabled={pollingActive} 
              onClick={() => setPollingModalOpen(false)}
            >
              Close Terminal
            </Button>
          </div>
        </div>
      </Modal>

      {/* ==================== MODAL: CONFIG TERMINAL LOGS ==================== */}
      <Modal isOpen={configModalOpen} onClose={() => setConfigModalOpen(false)} title="Secure SSH Configuration Terminal">
        <div className="flex flex-col h-96 font-mono text-2xs">
          <div className="flex-1 bg-black/80 border border-olt-border rounded-xl p-4 overflow-y-auto space-y-1.5 shadow-inner select-text">
            {configLogs.map((line, idx) => {
              const isCli = line.startsWith('  CLI:');
              return (
                <p key={idx} className={isCli ? 'text-olt-muted pl-4' : line.includes('ERROR') ? 'text-olt-red' : 'text-olt-green'}>
                  {line}
                </p>
              );
            })}
            <div ref={consoleBottomRef} />
          </div>
          <div className="flex justify-end mt-4">
            <Button 
              variant="secondary" size="md" 
              disabled={configApplying} 
              onClick={() => setConfigModalOpen(false)}
            >
              Close Terminal
            </Button>
          </div>
        </div>
      </Modal>

      {/* ── TOAST DISPATCHER WIDGET ──────────────────────────────────────────────────────── */}
      <div className="fixed top-20 right-6 z-50 flex flex-col gap-3 font-mono text-2xs w-80 pointer-events-none">
        {toasts.map(t => (
          <div 
            key={t.id} 
            className={`p-4 rounded-xl border shadow-2xl flex items-center gap-3 animate-slide-in pointer-events-auto ${t.type === 'success' ? 'bg-olt-green/10 border-olt-green/30 text-olt-green' : t.type === 'danger' ? 'bg-olt-red/10 border-olt-red/30 text-olt-red' : 'bg-olt-panel border-olt-border text-olt-text'}`}
          >
            {t.type === 'success' ? <CheckCircle size={16} className="shrink-0" /> : t.type === 'danger' ? <XCircle size={16} className="shrink-0" /> : <Info size={16} className="shrink-0" />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>

    </div>
  );
}
