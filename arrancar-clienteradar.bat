@echo off
setlocal
chcp 65001 >nul
title ClienteRadar IA
cd /d "%~dp0"

echo ============================================
echo            INICIANDO CLIENTERADAR IA
echo ============================================
echo.

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] No se ha encontrado Node.js.
    echo Instala Node.js y vuelve a ejecutar este archivo.
    echo.
    pause
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] No se ha encontrado npm.
    echo Revisa la instalacion de Node.js.
    echo.
    pause
    exit /b 1
)

if not exist ".env" (
    echo [ERROR] Falta el archivo .env
    echo Copia .env.example como .env y completa su configuracion.
    echo.
    pause
    exit /b 1
)

if not exist "node_modules\.bin\next.cmd" (
    echo Instalando dependencias por primera vez...
    echo.
    call npm install
    if errorlevel 1 (
        echo.
        echo [ERROR] No se han podido instalar las dependencias.
        echo.
        pause
        exit /b 1
    )
)

set "PORT=3000"

:find_port
node -e "const net=require('net');const s=net.createServer();s.once('error',()=>process.exit(1));s.once('listening',()=>s.close(()=>process.exit(0)));s.listen(Number(process.argv[1]),'::');" "%PORT%"
if not errorlevel 1 goto port_found
set /a PORT+=1
if %PORT% GTR 3010 goto no_port
goto find_port

:port_found
set "DB_STARTED=0"
for %%I in ("%~dp0..\..\database") do set "DB_ROOT=%%~fI"

if exist "%DB_ROOT%\pgsql\bin\pg_ctl.exe" (
    if exist "%DB_ROOT%\data\PG_VERSION" (
        echo Comprobando la base de datos local...
        "%DB_ROOT%\pgsql\bin\pg_isready.exe" -h localhost -p 5433 >nul 2>&1
        if errorlevel 1 (
            echo Iniciando PostgreSQL local...
            "%DB_ROOT%\pgsql\bin\pg_ctl.exe" -D "%DB_ROOT%\data" -l "%DB_ROOT%\postgres.log" start >nul
            if errorlevel 1 (
                echo.
                echo [ERROR] No se ha podido iniciar PostgreSQL local.
                echo Revisa el archivo database\postgres.log.
                echo.
                pause
                exit /b 1
            )
            set "DB_STARTED=1"
        )
        "%DB_ROOT%\pgsql\bin\pg_isready.exe" -h localhost -p 5433 >nul 2>&1
        if errorlevel 1 (
            echo [ERROR] PostgreSQL local no acepta conexiones en el puerto 5433.
            echo.
            pause
            exit /b 1
        )
    )
)

if not "%PORT%"=="3000" (
    echo El puerto 3000 esta ocupado. Se usara el puerto %PORT%.
    echo.
)
echo La aplicacion estara disponible en:
echo http://localhost:%PORT%
echo.
echo Manten esta ventana abierta mientras uses el CRM.
echo Para detenerlo, pulsa Ctrl+C.
echo.

call npm run dev -- --port %PORT%
set "EXIT_CODE=%ERRORLEVEL%"

if "%DB_STARTED%"=="1" (
    echo.
    echo Deteniendo la base de datos local...
    "%DB_ROOT%\pgsql\bin\pg_ctl.exe" -D "%DB_ROOT%\data" stop -m fast >nul
)

echo.
if not "%EXIT_CODE%"=="0" echo [ERROR] ClienteRadar se ha detenido con el codigo %EXIT_CODE%.
pause
exit /b %EXIT_CODE%

:no_port
echo [ERROR] No hay ningun puerto libre entre 3000 y 3010.
echo Cierra alguna instancia anterior del CRM y vuelve a intentarlo.
echo.
pause
exit /b 1
