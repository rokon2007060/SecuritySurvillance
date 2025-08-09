#!/bin/bash


# Open ML service terminal
gnome-terminal -- bash -c "
cd ml_service || exit;
echo 'Activating ML virtual environment...';
source venv_ml/bin/activate;
echo 'Running ML service...';
python app.py;
exec bash
"

sleep 3

# Open backend terminal
gnome-terminal -- bash -c "
echo 'Activating backend virtual environment...';
source venv/bin/activate;
cd backend || exit;
echo 'Running backend server...';
npm run dev;
exec bash
"


sleep 5

# Open frontend terminal
gnome-terminal -- bash -c "
cd frontend || exit;
echo 'Starting frontend...';
npm start;
exec bash
"


