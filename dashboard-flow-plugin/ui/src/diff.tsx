import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import DiffApp from './app/DiffApp';
import './styles.css';

const container = document.getElementById('root');
if (!container) throw new Error('missing #root container');

createRoot(container).render(
    <StrictMode>
        <DiffApp />
    </StrictMode>,
);
