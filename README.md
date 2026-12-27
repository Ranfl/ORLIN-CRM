ml service run
cd .\ml-service\
.\venv\Scripts\Activate.ps1              
uvicorn app.main:app --reload --port 8000

backend run
cd .\backend\
npm run dev

frontend run
cd .\frontend\
npm run build
npm run dev

ngrok
cd .\backend\
ngrok http 3000 / 5173