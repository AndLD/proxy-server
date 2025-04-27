@echo off
setlocal

:: Check if the IP address argument is provided
if "%~1"=="" (
    echo Usage: generate_cert.bat ^<IP_ADDRESS^>
    echo Example: generate_cert.bat 192.168.1.100
    exit /b 1
)

:: Set the IP address from the command line argument
set IP=%~1

:: Ensure the cert directory exists
if not exist "cert" (
    mkdir cert
)

:: Create the OpenSSL configuration file with the IP address
echo [req] > openssl.cnf
echo distinguished_name = req_distinguished_name >> openssl.cnf
echo x509_extensions = v3_ca >> openssl.cnf
echo. >> openssl.cnf
echo [req_distinguished_name] >> openssl.cnf
echo commonName = Common Name (e.g. server FQDN or YOUR name) >> openssl.cnf
echo. >> openssl.cnf
echo [v3_ca] >> openssl.cnf
echo subjectAltName = @alt_names >> openssl.cnf
echo. >> openssl.cnf
echo [alt_names] >> openssl.cnf
echo IP.1 = %IP% >> openssl.cnf

:: Run OpenSSL to generate the certificate and key
openssl req -x509 -newkey rsa:2048 -keyout cert\key.pem -out cert\cert.pem -days 365 -subj "/CN=%IP%" -extensions v3_ca -extensions v3_ca -config openssl.cnf

:: Check if OpenSSL succeeded
if %ERRORLEVEL% neq 0 (
    echo Error: OpenSSL command failed. Please ensure OpenSSL is installed and configured correctly.
    del openssl.cnf
    exit /b 1
)

:: Clean up the temporary config file
del openssl.cnf

echo Certificate and key have been generated in the cert folder.
echo cert.pem and key.pem are ready for use.

endlocal
