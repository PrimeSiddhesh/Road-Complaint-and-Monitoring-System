import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { adminService } from '../services/api';
import { getStates, getDistricts, getTalukas } from '../utils/locations';
import { validateFileSize, validateFileType, validatePhone } from '../utils/validators';

const AdminRegister = () => {
  const [states] = useState(getStates());
  const [districts, setDistricts] = useState([]);
  const [talukas, setTalukas] = useState([]);

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    mobile: '',
    username: '',
    email: '',
    password: '',
    state: '',
    district: '',
    taluka: ''
  });
  const [govIdFile, setGovIdFile] = useState(null);
  const [govIdPreview, setGovIdPreview] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [isOtpVerified, setIsOtpVerified] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpMessage, setOtpMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (otpCooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setOtpCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpCooldown]);

  // Update districts when state changes
  useEffect(() => {
    if (formData.state) {
      const availableDistricts = getDistricts(formData.state);
      setDistricts(availableDistricts);
      
      if (!availableDistricts.includes(formData.district)) {
        setFormData(prev => ({ ...prev, district: '' }));
      }
    } else {
      setDistricts([]);
      setFormData(prev => ({ ...prev, district: '' }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.state]);

  // Update talukas when district changes
  useEffect(() => {
    if (formData.state && formData.district) {
      const availableTalukas = getTalukas(formData.state, formData.district);
      setTalukas(availableTalukas);
      
      if (!availableTalukas.includes(formData.taluka)) {
        setFormData(prev => ({ ...prev, taluka: '' }));
      }
    } else {
      setTalukas([]);
      setFormData(prev => ({ ...prev, taluka: '' }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.district, formData.state]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));

    if (name === 'email') {
      setOtp('');
      setOtpSent(false);
      setIsOtpVerified(false);
      setOtpMessage('');
      setOtpCooldown(0);
    }
  };

  const handleGovIdChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!validateFileSize(file)) {
      setError('Government ID image size must be under 5MB.');
      return;
    }

    if (!validateFileType(file)) {
      setError('Invalid Government ID file type. Only JPG, PNG, GIF are allowed.');
      return;
    }

    setError('');
    setGovIdFile(file);
    setGovIdPreview(URL.createObjectURL(file));
  };

  const handleSendOtp = async () => {
    setError('');
    setOtpMessage('');
    const email = String(formData.email || '').trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email)) {
      setError('Please enter a valid email address before requesting an OTP.');
      return;
    }

    setOtpLoading(true);
    try {
      const res = await adminService.sendOtp(email);
      setOtpSent(true);
      setIsOtpVerified(false);
      setOtp('');
      setOtpCooldown(60);
      setOtpMessage(res.message || 'OTP sent to your email.');
    } catch (err) {
      setError(err.message || 'Failed to send OTP.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    setOtpMessage('');

    if (!otp || otp.trim().length !== 6) {
      setError('Please enter a valid 6-digit OTP.');
      return;
    }

    setOtpLoading(true);
    try {
      const res = await adminService.verifyOtp(formData.email, otp.trim());
      if (res?.isVerified) {
        setIsOtpVerified(true);
        setOtpMessage('Email verified! Upload your Government ID and submit your application.');
      }
    } catch (err) {
      setIsOtpVerified(false);
      setError(err.message || 'OTP verification failed.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!formData.firstName.trim() || !formData.lastName.trim()) {
      setError('Please enter both your Name and Surname.');
      return;
    }

    if (!validatePhone(formData.mobile)) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }

    if (!formData.taluka) {
      setError('Please select a Taluka.');
      return;
    }

    if (!isOtpVerified) {
      setError('Please verify your email address with OTP before submitting.');
      return;
    }

    if (!govIdFile) {
      setError('Please upload your Government ID photo for Super Admin verification.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      payload.append('firstName', formData.firstName.trim());
      payload.append('lastName', formData.lastName.trim());
      payload.append('mobile', formData.mobile.replace(/\D/g, ''));
      payload.append('state', formData.state);
      payload.append('district', formData.district);
      payload.append('taluka', formData.taluka);
      payload.append('username', formData.username.trim());
      payload.append('email', formData.email.trim().toLowerCase());
      payload.append('password', formData.password);
      payload.append('governmentId', govIdFile);

      const data = await adminService.register(payload);
      setSuccess(data.message);
      setFormData({ firstName: '', lastName: '', mobile: '', username: '', email: '', password: '', state: '', district: '', taluka: '' });
      setGovIdFile(null);
      setGovIdPreview('');
      setOtp('');
      setOtpSent(false);
      setIsOtpVerified(false);
      setOtpMessage('');
      setTimeout(() => navigate('/taluka-admin/login'), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-header">
          <h1>Taluka Admin Registration</h1>
          <p>Verify your email and submit your Government ID for Super Admin approval</p>
        </div>
        
        {error && <div className="alert alert-error">{error}</div>}
        {otpMessage && <div className="alert alert-success">{otpMessage}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-row">
            <div className="form-group">
              <label>First Name *</label>
              <input
                type="text"
                name="firstName"
                value={formData.firstName}
                onChange={handleChange}
                placeholder="Enter your first name"
                required
              />
            </div>

            <div className="form-group">
              <label>Surname (Last Name) *</label>
              <input
                type="text"
                name="lastName"
                value={formData.lastName}
                onChange={handleChange}
                placeholder="Enter your surname"
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Mobile Number *</label>
            <input
              type="tel"
              name="mobile"
              value={formData.mobile}
              onChange={(e) => setFormData(prev => ({ ...prev, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) }))}
              placeholder="10-digit mobile number"
              maxLength={10}
              required
            />
          </div>

          <div className="form-group">
            <label>State *</label>
            <select name="state" value={formData.state} onChange={handleChange} required>
              <option value="">Select State</option>
              {states.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>District *</label>
            <select name="district" value={formData.district} onChange={handleChange} required disabled={!formData.state}>
              <option value="">Select District</option>
              {districts.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Taluka *</label>
            <select name="taluka" value={formData.taluka} onChange={handleChange} required disabled={!formData.district}>
              <option value="">Select Taluka</option>
              {talukas.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Admin Username *</label>
            <input 
              type="text" 
              name="username" 
              value={formData.username} 
              onChange={handleChange} 
              placeholder="e.g. haveli_admin"
              required 
            />
          </div>

          <div className="form-group">
            <label>Email Address (OTP Required) *</label>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <input 
                type="email" 
                name="email" 
                value={formData.email} 
                onChange={handleChange} 
                placeholder="e.g. admin@taluka.gov.in"
                required 
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleSendOtp}
                disabled={otpLoading || !formData.email.trim() || (otpSent && otpCooldown > 0)}
              >
                {otpLoading ? 'Sending...' : (otpSent ? 'Resend OTP' : 'Send OTP')}
              </button>
            </div>
            {otpSent && !isOtpVerified && (
              <p className="help-text" style={{ marginTop: '0.4rem' }}>
                {otpCooldown > 0 ? `You can resend OTP in ${otpCooldown}s` : 'You can resend OTP now'}
              </p>
            )}
          </div>

          {otpSent && (
            <div className="form-group">
              <label>Enter 6-digit OTP *</label>
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit OTP"
                maxLength={6}
                disabled={isOtpVerified}
              />
              <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleVerifyOtp}
                  disabled={otpLoading || isOtpVerified || otp.length !== 6}
                >
                  {otpLoading ? 'Verifying...' : (isOtpVerified ? 'Verified' : 'Verify OTP')}
                </button>
                {isOtpVerified && (
                  <span style={{ color: '#2e7d32', fontWeight: 600 }}>Email verified</span>
                )}
              </div>
            </div>
          )}

          <div className="form-group">
            <label>Government ID Photo (for Super Admin Verification) *</label>
            <input
              type="file"
              accept="image/*"
              onChange={handleGovIdChange}
              required
            />
            {govIdPreview && (
              <div style={{ marginTop: '0.6rem', textAlign: 'center' }}>
                <img
                  src={govIdPreview}
                  alt="Government ID preview"
                  style={{ maxWidth: '100%', maxHeight: '180px', borderRadius: '8px', border: '1px solid var(--border-color)' }}
                />
              </div>
            )}
          </div>

          <div className="form-group">
            <label>Password *</label>
            <input 
              type="password" 
              name="password" 
              value={formData.password} 
              onChange={handleChange} 
              placeholder="Create a strong password"
              required 
            />
          </div>

          <button type="submit" disabled={submitting || !isOtpVerified || !govIdFile} className="btn btn-primary">
            {submitting ? 'Submitting Application...' : 'Submit Application'}
          </button>
          {(!isOtpVerified || !govIdFile) && (
            <p className="help-text" style={{ marginTop: '0.5rem' }}>
              Verify your email OTP and upload your Government ID photo to submit.
            </p>
          )}
        </form>

        <div className="auth-footer">
          <p>Already approved? <Link to="/taluka-admin/login">Login here</Link></p>
          <p>Are you the Super Admin? <Link to="/superadmin/login">Super Admin Login</Link></p>
        </div>
      </div>
    </div>
  );
};

export default AdminRegister;
