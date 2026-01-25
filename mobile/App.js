import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, SafeAreaView, KeyboardAvoidingView, Platform, Vibration, Dimensions, Linking } from 'react-native';
import * as Location from 'expo-location';
import axios from 'axios';
import { StatusBar } from 'expo-status-bar';

// Replace with your local IP if running on device!
// Port 5003 (backend)
const API_URL = 'http://192.168.1.52:5003/api';

export default function App() {
  const [token, setToken] = useState(null);
  const [accessCode, setAccessCode] = useState('');
  const [seniorInfo, setSeniorInfo] = useState(null); // { id, name, caregiverName }
  const [loading, setLoading] = useState(false);
  const [isSOS, setIsSOS] = useState(false);
  const [locationMsg, setLocationMsg] = useState('Initializing GPS...');

  // --- LOCATION SERVICE ---
  useEffect(() => {
    let intervalId;
     if (token) {
       // Send immediately
       sendLocation(token, isSOS);
       // Then every 3 seconds for faster SOS propagation
       intervalId = setInterval(() => {
         sendLocation(token, isSOS);
       }, 3000);
     }
    return () => {
      if(intervalId) clearInterval(intervalId); 
    };
  }, [token, isSOS]);

  const sendLocation = async (authToken, sosState) => {
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationMsg('Permission to access location was denied');
        return;
      }

      let location = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = location.coords;
      
      setLocationMsg(`GPS: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);

      await axios.post(`${API_URL}/locations`, {
        latitude,
        longitude,
        isSOS: sosState
      }, {
        headers: { Authorization: `Bearer ${authToken}` }
      });

    } catch (err) {
      console.log('Location Send Error:', err.message);
      // If senior was deleted on caregiver side, backend returns 401
      if(err.response?.status === 401) {
        handleLogout();
        return;
      }
      setLocationMsg('Error sending location');
    }
  };

  // --- AUTHENTICATION ---
  const handleLogin = async () => {
    if(!accessCode) {
        setLocationMsg("Wprowadź kod dostępu.");
        return;
    }

    setLoading(true);
    try {
        const res = await axios.post(`${API_URL}/seniors/auth`, {
            accessCode: accessCode
        });

        if(res.data.status === 'success') {
            setToken(res.data.token);
            setSeniorInfo(res.data.data.senior);
            setLoading(false);
        }
    } catch (err) {
        setLoading(false);
        const msg = err.response?.data?.message || err.message;
        setLocationMsg("Błąd logowania: " + msg);
    }
  };

  const handleLogout = () => {
      setToken(null);
      setSeniorInfo(null);
      setAccessCode('');
      setIsSOS(false);
  };

  // --- SOS HANDLER ---
  const handleSOS = () => {
      Vibration.vibrate(500); // Haptic feedback
      const newState = !isSOS;
      setIsSOS(newState);
      
      // Send alert immediately
      sendLocation(token, newState);
  };

  if (!token) {
    // LOGIN SCREEN (Code Entry)
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.authContainer}>
            <Text style={styles.title}>SafeWalk Senior</Text>
            <Text style={styles.subtitle}>Wprowadź kod od opiekuna</Text>

            <TextInput 
              style={styles.codeInput}
              value={accessCode}
              onChangeText={setAccessCode}
              placeholder="000 000"
              keyboardType="number-pad"
              maxLength={6}
              textAlign="center"
            />

            <TouchableOpacity style={styles.loginButton} onPress={handleLogin} disabled={loading}>
                 {loading ? <ActivityIndicator color="#fff"/> : <Text style={styles.loginButtonText}>POŁĄCZ</Text>}
            </TouchableOpacity>
        </View>
        <StatusBar style="auto" />
      </SafeAreaView>
    );
  }

  // MAIN SENIOR SCREEN
  return (
    <SafeAreaView style={styles.container}>
      
      {/* HEADER */}
      <View style={styles.header}>
          <Text style={styles.headerText}>Witaj, {seniorInfo?.name || 'Senior'}</Text>
          <Text style={styles.statusText}>{locationMsg}</Text>
      </View>

      {/* SOS BUTTON - MAIN CONTENT */}
      <View style={styles.sosContainer}>
         <TouchableOpacity 
            style={[styles.sosButton, isSOS && styles.sosActive]} 
            onPress={handleSOS}
            activeOpacity={0.7}
         >
             <Text style={styles.sosText}>{isSOS ? "ALARM\nWYSŁANY" : "SOS"}</Text>
         </TouchableOpacity>
         
         {isSOS && (
           <>
             <Text style={styles.sosHelpText}>Pomoc jest w drodze!</Text>
             <View style={styles.callButtons}>
                <TouchableOpacity 
                  style={styles.callButton} 
                  onPress={() => Linking.openURL('tel:999')}
                >
                  <Text style={styles.callButtonText}>📞 Zadzwoń 999</Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={styles.callButton}
                  onPress={() => Linking.openURL('tel:+48123456789')}
                >
                  <Text style={styles.callButtonText}>📞 Zadzwoń do opiekuna</Text>
                </TouchableOpacity>
             </View>
           </>
         )}
      </View>

      {/* FOOTER */}
      <View style={styles.footer}>
          <Text style={styles.caregiverText}>Opiekun: {seniorInfo?.caregiverName || 'Nieznany'}</Text>
          
          <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
              <Text style={styles.logoutText}>Wyloguj</Text>
          </TouchableOpacity>
      </View>

      <StatusBar style="auto" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  authContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 18,
    color: '#666',
    marginBottom: 40,
  },
  codeInput: {
    fontSize: 32,
    letterSpacing: 5,
    borderBottomWidth: 2,
    borderColor: '#007bff',
    width: '80%',
    padding: 10,
    marginBottom: 40,
    color: '#333'
  },
  loginButton: {
    backgroundColor: '#007bff',
    paddingVertical: 15,
    paddingHorizontal: 60,
    borderRadius: 30,
    width: '100%',
    alignItems: 'center'
  },
  loginButtonText: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
  },
  header: {
    padding: 20,
    backgroundColor: '#f8f9fa',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    alignItems: 'center',
    paddingTop: Platform.OS === 'android' ? 40 : 20
  },
  headerText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333'
  },
  statusText: {
    color: '#888',
    fontSize: 12,
    marginTop: 5
  },
  sosContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sosButton: {
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: '#d32f2f', // Red
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    borderWidth: 8,
    borderColor: '#b71c1c'
  },
  sosActive: {
      backgroundColor: '#ff5252',
      borderColor: '#d32f2f',
      transform: [{ scale: 1.05 }]
  },
  sosText: {
      color: 'white',
      fontSize: 48,
      fontWeight: 'bold',
      textAlign: 'center'
  },
  sosHelpText: {
      marginTop: 30,
      fontSize: 24,
      color: '#d32f2f',
      fontWeight: 'bold'
  },
  footer: {
      padding: 20,
      borderTopWidth: 1,
      borderColor: '#eee',
      backgroundColor: '#f8f9fa',
      alignItems: 'center'
  },
  caregiverText: {
      fontSize: 18,
      marginBottom: 15,
      color: '#333'
  },
  logoutButton: {
      padding: 10,
  },
  logoutText: {
      color: '#666',
      textDecorationLine: 'underline',
      fontSize: 16
  },
  callButtons: {
      marginTop: 20,
      width: '80%',
      gap: 10
  },
  callButton: {
      backgroundColor: '#28a745',
      padding: 15,
      borderRadius: 10,
      alignItems: 'center',
      marginBottom: 10
  },
  callButtonText: {
      color: 'white',
      fontSize: 18,
      fontWeight: 'bold'
  }
});
