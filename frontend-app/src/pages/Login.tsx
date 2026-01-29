import React from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const Login: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();

  const handleSuccess = async (response: any) => {
    try {
      const res = await axios.post(`${import.meta.env.VITE_API_URL}/api/user/google`, {
        credential: response.credential,
      });

      if (res.data.success) {
        login(res.data.token, res.data.user);
        navigate('/');
      }
    } catch (error) {
      console.error('Login failed:', error);
      alert('Login failed. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-sm w-full bg-white rounded-xl shadow-sm p-8 space-y-6 border border-gray-100 font-sans">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-6">Login</h1>
        </div>

        <div className="flex flex-col space-y-4">
          <div className="flex justify-center">
            <GoogleLogin
              onSuccess={handleSuccess}
              onError={() => console.log('Login Failed')}
              useOneTap
              shape="pill"
              theme="outline"
              text="signin_with"
              width="320"
            />
          </div>

          <div className="flex items-center space-x-3 text-gray-400 py-2">
            <div className="flex-1 border-t border-gray-100"></div>
            <span className="text-[10px] uppercase tracking-widest font-medium">or sign up through email</span>
            <div className="flex-1 border-t border-gray-100"></div>
          </div>

          <div className="space-y-4">
            <input 
              type="text" 
              placeholder="Email ID" 
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-primary-500 transition-all"
            />
            <input 
              type="password" 
              placeholder="Password" 
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-primary-500 transition-all"
            />
            
            <button className="w-full py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-lg font-semibold text-sm transition-colors shadow-sm">
              Login
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
