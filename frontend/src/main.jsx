/*
 * Copyright (C) 2024 Rishap Raj Chaudhary
 * This software is licensed under GPL v3.0
 * See LICENSE file for details.
 */

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
