@echo off
echo ========================================
echo   ShopAgent - Setup and Start
echo ========================================

echo.
echo [1/3] Removing old Docker images to force clean build...
docker rmi shopagent-backend:latest 2>nul
docker rmi shopagent-frontend:latest 2>nul
docker builder prune -f

echo.
echo [2/3] Checking .env file...
if not exist .env (
    copy .env.example .env
    echo.
    echo  *** IMPORTANT: Open .env and add your OpenRouter API key ***
    echo  *** File is at: %CD%\.env ***
    echo.
    notepad .env
    pause
)

echo.
echo [3/3] Building and starting ShopAgent...
docker-compose build --no-cache
docker-compose up

pause
