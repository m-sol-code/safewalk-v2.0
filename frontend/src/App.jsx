import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import MapComponent from './components/Map';

// --- STYLES ---
const styles = {
  container: { fontFamily: 'Segoe UI, sans-serif', maxWidth: '1200px', margin: '0 auto', padding: '20px' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px', borderBottom: '1px solid #eee', paddingBottom: '10px' },
  card: { border: '1px solid #ddd', borderRadius: '8px', padding: '20px', marginBottom: '15px', background: 'white', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' },
  btn: { padding: '8px 16px', borderRadius: '4px', border: 'none', cursor: 'pointer', fontSize: '14px', fontWeight: '500' },
  primaryBtn: { background: '#007bff', color: 'white' },
  dangerBtn: { background: '#dc3545', color: 'white' },
  successBtn: { background: '#28a745', color: 'white' },
  input: { padding: '10px', borderRadius: '4px', border: '1px solid #ddd', width: '100%', boxSizing: 'border-box', marginBottom: '10px' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' },
  modalOverlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 },
  modalContent: { background: 'white', padding: '30px', borderRadius: '8px', width: '500px', maxWidth: '90%' },
  sosOverlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(220, 53, 69, 0.95)', color: 'white', zIndex: 2000, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }
};

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [view, setView] = useState('dashboard'); // dashboard, profile, map
  const [selectedSenior, setSelectedSenior] = useState(null);
  
  // Data
  const [seniors, setSeniors] = useState([]);
  const [locations, setLocations] = useState([]);
  const [activeSOS, setActiveSOS] = useState(null); // Senior Object if SOS active

  // Login State
  const [isRegister, setIsRegister] = useState(false);
  const [authData, setAuthData] = useState({ name: '', email: '', password: '' });
  const [authError, setAuthError] = useState('');

  // Add Senior Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newSeniorData, setNewSeniorData] = useState({ name: '', surname: '', age: '', medicalInfo: { condition: '', meds: '', doctor: '' } });
  const [generatedCode, setGeneratedCode] = useState(null);

  // Edit Senior State
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({});

  // --- POLLING ---
  useEffect(() => {
    if(!token) return;

        fetchData();
        const interval = setInterval(fetchData, 2000); // Poll every 2s for faster SOS
    return () => clearInterval(interval);
  }, [token]);

  const fetchData = async () => {
    try {
        const res = await axios.get('/api/caregiver/seniors', {
            headers: { Authorization: `Bearer ${token}` }
        });
        const list = res.data.data.seniors;
        setSeniors(list);

        // Check for SOS
        const sosSenior = list.find(s => s.isSOS && !s.sosAccepted);
        if (sosSenior) {
            setActiveSOS(sosSenior);
        } else {
             if(activeSOS && !list.find(s => s.id === activeSOS.id && s.isSOS)) {
                 setActiveSOS(null);
             }
        }

        // Fetch ALL Locations for map
        const resLoc = await axios.get('/api/locations', { headers: { Authorization: `Bearer ${token}` } });
        let allLocs = resLoc.data.data.locations || [];
        
        // Sort by timestamp descending (newest first)
        allLocs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        
        setLocations(allLocs);

    } catch (err) {
        if(err.response?.status === 401) logout();
    }
  };

  // --- ACTIONS ---
  const handleAuth = async (e) => {
      e.preventDefault();
      try {
          const url = isRegister ? '/api/caregivers/register' : '/api/caregivers/login';
          const res = await axios.post(url, authData);
          const newToken = res.data.token;
          localStorage.setItem('token', newToken);
          setToken(newToken);
          setAuthError('');
      } catch (err) {
          setAuthError(err.response?.data?.message || 'Auth failed');
      }
  };

  const logout = () => {
      localStorage.removeItem('token');
      setToken(null);
      setSeniors([]);
  };

  const handleAddSenior = async () => {
      try {
          const res = await axios.post('/api/caregiver/seniors', newSeniorData, {
              headers: { Authorization: `Bearer ${token}` }
          });
          setGeneratedCode(res.data.data.senior.accessCode);
          fetchData();
      } catch (err) {
          alert('Error: ' + err.message);
      }
  };

  const handleAckSOS = async () => {
      if(!activeSOS) return;
      try {
          await axios.post(`/api/caregiver/seniors/${activeSOS.id}/ack`, {}, {
              headers: { Authorization: `Bearer ${token}` }
          });
          // Allow navigation to map
          setActiveSOS(prev => ({ ...prev, sosAccepted: true }));
      } catch(err) {
          console.error(err);
      }
  };

  const goToMap = (senior) => {
      setSelectedSenior(senior);
      setView('map');
      setActiveSOS(null); // Close overlay if open
  };

  const deleteSenior = async (id) => {
      if(!window.confirm("Are you sure?")) return;
      await axios.delete(`/api/caregiver/seniors/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
      });
      // Reset view if we deleted the selected senior
      if(selectedSenior?.id === id) {
          setSelectedSenior(null);
          setView('dashboard');
      }
      fetchData();
  };

  const updateSenior = async () => {
    try {
      await axios.put(`/api/caregiver/seniors/${selectedSenior.id}`, editData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setIsEditing(false);
      fetchData();
      // Update selectedSenior with new data
      setSelectedSenior({...selectedSenior, ...editData});
    } catch (err) {
      alert('Error updating senior: ' + (err.response?.data?.error || err.message));
    }
  };

  const startEditing = () => {
    setEditData({
      name: selectedSenior.name,
      surname: selectedSenior.surname,
      age: selectedSenior.age,
      medicalInfo: {
        condition: selectedSenior.medicalInfo?.condition || '',
        meds: selectedSenior.medicalInfo?.meds || '',
        doctor: selectedSenior.medicalInfo?.doctor || ''
      }
    });
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setEditData({});
  };
  
  // Get locations for map: all if no senior selected, last 5 for selected senior
  const getDisplayLocations = () => {
      if (selectedSenior) {
          // Get last 5 locations for this senior (already sorted newest first)
          return locations
              .filter(l => {
                  const uid = l.user?.id || l.user;
                  return uid?.toString() === selectedSenior.id?.toString();
              })
              .slice(0, 5); // Last 5
      } else {
          // Get latest location for each senior (for map overview)
          const latestMap = new Map();
          
          // Filter only locations for seniors that belong to this caregiver
          const seniorIds = new Set(seniors.map(s => s.id.toString()));
          
          locations.forEach(loc => {
              const uid = loc.user?.id || loc.user;
              if (!uid) return;
              const uidStr = uid.toString();
              
              // Only show locations for seniors that belong to this caregiver
              if (!seniorIds.has(uidStr)) return;
              
              // locations already sorted by newest first, so first occurrence is the latest
              if (!latestMap.has(uidStr)) {
                  latestMap.set(uidStr, loc);
              }
          });
          return Array.from(latestMap.values());
      }
  };

  // --- VIEWS ---

  if (!token) {
      return (
          <div style={{display: 'flex', justifyContent: 'center', marginTop: '50px', fontFamily: 'sans-serif'}}>
              <div style={styles.card}>
                  <h2 style={{textAlign:'center'}}>{isRegister ? 'Caregiver Registration' : 'Caregiver Login'}</h2>
                  <form onSubmit={handleAuth}>
                      {isRegister && <input style={styles.input} placeholder="Full Name" value={authData.name} onChange={e => setAuthData({...authData, name: e.target.value})} required />}
                      <input style={styles.input} placeholder="Email" type="email" value={authData.email} onChange={e => setAuthData({...authData, email: e.target.value})} required />
                      <input style={styles.input} placeholder="Password" type="password" value={authData.password} onChange={e => setAuthData({...authData, password: e.target.value})} required />
                      {authError && <p style={{color: 'red'}}>{authError}</p>}
                      <button style={{...styles.btn, ...styles.primaryBtn, width: '100%'}} type="submit">{isRegister ? 'Register' : 'Login'}</button>
                  </form>
                  <p style={{textAlign:'center', cursor: 'pointer', color: '#007bff'}} onClick={() => setIsRegister(!isRegister)}>
                      {isRegister ? 'Already have an account? Login' : 'Need account? Register'}
                  </p>
              </div>
          </div>
      );
  }

  // SOS ALERT OVERLAY
  const sosAlert = activeSOS && !activeSOS.sosAccepted ? (
      <div style={styles.modalOverlay}>
          <div style={{...styles.modalContent, textAlign: 'center', borderTop: '5px solid #dc3545'}}>
              <h1 style={{fontSize: '2.5em', margin: '0 0 15px 0', color: '#dc3545'}}>🚨 SOS ALERT!</h1>
              <h2 style={{margin: '10px 0'}}>{activeSOS.name} {activeSOS.surname}</h2>
              <p style={{fontSize: '1.2em', margin: '5px 0'}}>Age: {activeSOS.age}</p>
              <div style={{marginTop: '25px'}}>
                  <button onClick={handleAckSOS} style={{...styles.btn, ...styles.successBtn, fontSize: '1.2em', padding: '12px 30px'}}>
                      ACKNOWLEDGE
                  </button>
              </div>
          </div>
      </div>
  ) : null;

  return (
      <div style={styles.container}>
          {sosAlert}
          <header style={styles.header}>
              <h2>SafeWalk Caregiver Panel</h2>
              <div style={{display:'flex', gap: '10px'}}>
                <button onClick={logout} style={{...styles.btn, ...styles.dangerBtn}}>Logout</button>
              </div>
          </header>

          {/* DASHBOARD VIEW */}
          {view === 'dashboard' && (
              <div style={{display: 'flex', flexDirection: 'column', height: 'calc(100vh - 100px)', gap: '20px'}}>
                  {/* MAP SECTION */}
                  <div style={{flex: 1, border: '1px solid #ddd', borderRadius: '8px', overflow: 'hidden'}}>
                      <MapComponent locations={getDisplayLocations()} />
                  </div>

                  {/* SENIORS LIST SECTION */}
                  <div>
                      <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom: '15px'}}>
                          <h3>My Seniors {selectedSenior && `(Showing: ${selectedSenior.name})`}</h3>
                          <div style={{display: 'flex', gap: '10px'}}>
                              {selectedSenior && (
                                  <button onClick={() => { setSelectedSenior(null); }} style={{...styles.btn, background: '#6c757d', color: 'white'}}>
                                      Clear Selection
                                  </button>
                              )}
                              <button onClick={() => { setGeneratedCode(null); setShowAddModal(true); }} style={{...styles.btn, ...styles.successBtn}}>+ Add Senior</button>
                          </div>
                      </div>
                      
                      <div style={{display: 'flex', gap: '10px', overflowX: 'auto', paddingBottom: '10px'}}>
                          {seniors.map(senior => (
                               <div 
                                   key={senior.id}
                                   onClick={() => setSelectedSenior(selectedSenior?.id === senior.id ? null : senior)}
                                   style={{
                                       ...styles.card,
                                       minWidth: '280px',
                                       borderLeft: senior.isSOS ? '5px solid red' : '5px solid green',
                                       background: selectedSenior?.id === senior.id ? '#e3f2fd' : (senior.isSOS ? '#fff5f5' : 'white'),
                                       cursor: 'pointer',
                                       border: selectedSenior?.id === senior.id ? '2px solid #007bff' : '1px solid #ddd',
                                       transition: 'all 0.2s'
                                   }}
                               >
                                   <div style={{display:'flex', justifyContent:'space-between', alignItems: 'start'}}>
                                       <h4 style={{margin: '0 0 10px 0'}}>{senior.name} {senior.surname}</h4>
                                       {senior.isSOS && <span style={{color: 'red', fontWeight: 'bold', fontSize: '0.8em'}}>SOS!</span>}
                                   </div>
                                   <p style={{margin: '5px 0'}}><strong>Age:</strong> {senior.age}</p>
                                   <p style={{margin: '5px 0'}}><strong>Status:</strong> <span style={{color: senior.isSOS ? 'red' : 'green'}}>{senior.isSOS ? 'ALARM' : 'Normal'}</span></p>
                                   
                                   <div style={{display:'flex', gap: '8px', marginTop: '12px'}}>
                                       <button onClick={(e) => { e.stopPropagation(); setSelectedSenior(senior); setView('profile'); }} style={{...styles.btn, background: '#17a2b8', color: 'white', flex: 1, fontSize: '12px'}}>Details</button>
                                       <button onClick={(e) => { e.stopPropagation(); deleteSenior(senior.id); }} style={{...styles.btn, ...styles.dangerBtn, flex: 1, fontSize: '12px'}}>Delete</button>
                                   </div>
                               </div>
                          ))}
                      </div>
                  </div>
              </div>
          )}

          {/* PROFILE VIEW */}
          {view === 'profile' && selectedSenior && (
               <div style={styles.card}>
                   <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px'}}>
                       <button onClick={() => setView('dashboard')} style={{...styles.btn, background: '#6c757d', color: 'white'}}>Back to Dashboard</button>
                       {!isEditing ? (
                           <button onClick={startEditing} style={{...styles.btn, ...styles.primaryBtn}}>Edit</button>
                       ) : (
                           <div style={{display: 'flex', gap: '10px'}}>
                               <button onClick={updateSenior} style={{...styles.btn, ...styles.successBtn}}>Save</button>
                               <button onClick={cancelEditing} style={{...styles.btn, background: '#6c757d', color: 'white'}}>Cancel</button>
                           </div>
                       )}
                   </div>
                   
                   {!isEditing ? (
                       <>
                           <h2>Profile: {selectedSenior.name} {selectedSenior.surname}</h2>
                           <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px'}}>
                               <div>
                                   <h3>Personal Information</h3>
                                   <p><strong>Name:</strong> {selectedSenior.name}</p>
                                   <p><strong>Surname:</strong> {selectedSenior.surname}</p>
                                   <p><strong>Age:</strong> {selectedSenior.age}</p>
                                   <h3 style={{marginTop: '20px'}}>Medical Information</h3>
                                   <p><strong>Conditions:</strong> {selectedSenior.medicalInfo?.condition || 'None'}</p>
                                   <p><strong>Medications:</strong> {selectedSenior.medicalInfo?.meds || 'None'}</p>
                                   <p><strong>Doctor:</strong> {selectedSenior.medicalInfo?.doctor || 'Not listed'}</p>
                               </div>
                               <div>
                                   <h3>Account Info</h3>
                                   <p><strong>Access Code:</strong> <span style={{fontSize:'1.2em', fontWeight:'bold', fontFamily:'monospace'}}>{selectedSenior.accessCode}</span></p>
                                   <p><strong>Created:</strong> {new Date(selectedSenior.createdAt).toLocaleDateString()}</p>
                               </div>
                           </div>
                       </>
                   ) : (
                       <>
                           <h2>Edit Profile</h2>
                           <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px'}}>
                               <div>
                                   <h3>Personal Information</h3>
                                   <label style={{display: 'block', marginBottom: '10px'}}>
                                       <strong>Name:</strong>
                                       <input 
                                           type="text" 
                                           value={editData.name} 
                                           onChange={(e) => setEditData({...editData, name: e.target.value})}
                                           style={styles.input}
                                       />
                                   </label>
                                   <label style={{display: 'block', marginBottom: '10px'}}>
                                       <strong>Surname:</strong>
                                       <input 
                                           type="text" 
                                           value={editData.surname} 
                                           onChange={(e) => setEditData({...editData, surname: e.target.value})}
                                           style={styles.input}
                                       />
                                   </label>
                                   <label style={{display: 'block', marginBottom: '10px'}}>
                                       <strong>Age:</strong>
                                       <input 
                                           type="number" 
                                           value={editData.age} 
                                           onChange={(e) => setEditData({...editData, age: e.target.value})}
                                           style={styles.input}
                                       />
                                   </label>
                                   
                                   <h3 style={{marginTop: '20px'}}>Medical Information</h3>
                                   <label style={{display: 'block', marginBottom: '10px'}}>
                                       <strong>Conditions:</strong>
                                       <textarea 
                                           value={editData.medicalInfo?.condition || ''} 
                                           onChange={(e) => setEditData({...editData, medicalInfo: {...editData.medicalInfo, condition: e.target.value}})}
                                           style={{...styles.input, minHeight: '60px', resize: 'vertical'}}
                                       />
                                   </label>
                                   <label style={{display: 'block', marginBottom: '10px'}}>
                                       <strong>Medications:</strong>
                                       <textarea 
                                           value={editData.medicalInfo?.meds || ''} 
                                           onChange={(e) => setEditData({...editData, medicalInfo: {...editData.medicalInfo, meds: e.target.value}})}
                                           style={{...styles.input, minHeight: '60px', resize: 'vertical'}}
                                       />
                                   </label>
                                   <label style={{display: 'block', marginBottom: '10px'}}>
                                       <strong>Doctor:</strong>
                                       <input 
                                           type="text" 
                                           value={editData.medicalInfo?.doctor || ''} 
                                           onChange={(e) => setEditData({...editData, medicalInfo: {...editData.medicalInfo, doctor: e.target.value}})}
                                           style={styles.input}
                                       />
                                   </label>
                               </div>
                               <div>
                                   <h3>Account Info</h3>
                                   <p><strong>Access Code:</strong> <span style={{fontSize:'1.2em', fontWeight:'bold', fontFamily:'monospace'}}>{selectedSenior.accessCode}</span></p>
                                   <p><strong>Created:</strong> {new Date(selectedSenior.createdAt).toLocaleDateString()}</p>
                                   <p style={{marginTop: '20px', color: '#666', fontSize: '14px'}}>Access code cannot be changed</p>
                               </div>
                           </div>
                       </>
                   )}
               </div>
          )}

          {/* MAP VIEW */}
          {view === 'map' && (
               <div style={{height: '600px', display: 'flex', flexDirection: 'column'}}>
                   <div style={{marginBottom: '10px', display:'flex', justifyContent:'space-between', alignItems: 'center'}}>
                       <button onClick={() => { setView('dashboard'); setSelectedSenior(null); }}>Back to Dashboard</button>
                       <h3>{selectedSenior ? `History: ${selectedSenior.name} (Last 5)` : 'All Seniors - Map'}</h3>
                       {selectedSenior && <button onClick={() => setSelectedSenior(null)} style={{...styles.btn, background: '#6c757d', color: 'white'}}>View All</button>}
                   </div>
                   <div style={{flex: 1, border:'1px solid #ddd'}}>
                       <MapComponent locations={getDisplayLocations()} />
                   </div>
               </div>
          )}

          {/* ADD SENIOR MODAL */}
          {showAddModal && (
              <div style={styles.modalOverlay}>
                  <div style={styles.modalContent}>
                      {!generatedCode ? (
                          <>
                            <h3>Add Monitor Senior</h3>
                            <input style={styles.input} placeholder="First Name" onChange={e => setNewSeniorData({...newSeniorData, name: e.target.value})} />
                            <input style={styles.input} placeholder="Last Name" onChange={e => setNewSeniorData({...newSeniorData, surname: e.target.value})} />
                            <input style={styles.input} placeholder="Age" type="number" onChange={e => setNewSeniorData({...newSeniorData, age: e.target.value})} />
                            
                            <h4>Medical Details</h4>
                            <input style={styles.input} placeholder="Condition (e.g. Dementia)" 
                                   onChange={e => setNewSeniorData({...newSeniorData, medicalInfo: {...newSeniorData.medicalInfo, condition: e.target.value}})} />
                            <input style={styles.input} placeholder="Medications" 
                                   onChange={e => setNewSeniorData({...newSeniorData, medicalInfo: {...newSeniorData.medicalInfo, meds: e.target.value}})} />
                            <input style={styles.input} placeholder="Doctor Contact" 
                                   onChange={e => setNewSeniorData({...newSeniorData, medicalInfo: {...newSeniorData.medicalInfo, doctor: e.target.value}})} />
                            
                            <div style={{marginTop: '20px', display:'flex', justifyContent:'flex-end', gap: '10px'}}>
                                <button onClick={() => setShowAddModal(false)} style={styles.btn}>Cancel</button>
                                <button onClick={handleAddSenior} style={{...styles.btn, ...styles.successBtn}}>Generate Code</button>
                            </div>
                          </>
                      ) : (
                          <div style={{textAlign: 'center'}}>
                              <h3 style={{color: 'green'}}>Success!</h3>
                              <p>Give this code to the senior to enter in their app:</p>
                              <div style={{fontSize: '3em', fontWeight: 'bold', margin: '20px 0', letterSpacing: '5px'}}>
                                  {generatedCode}
                              </div>
                              <button onClick={() => { setShowAddModal(false); setGeneratedCode(null); }} style={{...styles.btn, ...styles.primaryBtn}}>Done</button>
                          </div>
                      )}
                  </div>
              </div>
          )}
      </div>
  );
}
