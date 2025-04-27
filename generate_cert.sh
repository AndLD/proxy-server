#!/bin/bash

# Check if the IP address argument is provided
if [ -z "$1" ]; then
    echo "Usage: generate_cert.sh <IP_ADDRESS>"
    echo "Example: generate_cert.sh 192.168.1.100"
    exit 1
fi

# Set the IP address from the command line argument
IP="$1"

# Ensure the cert directory exists
mkdir -p "cert"

# Create the OpenSSL configuration file with the IP address
cat <<EOF > openssl.cnf
[req]
distinguished_name = req_distinguished_name
x509_extensions = v3_ca

[req_distinguished_name]
commonName = Common Name (e.g. server FQDN or YOUR name)

[v3_ca]
subjectAltName = @alt_names

[alt_names]
IP.1 = $IP
EOF

# Run OpenSSL to generate the certificate and key
openssl req -x509 -newkey rsa:2048 -keyout cert/key.pem -out cert/cert.pem -days 365 -subj "/CN=$IP" -extensions v3_ca -config openssl.cnf -nodes

# Check if OpenSSL succeeded
if [ "$?" -ne 0 ]; then
    echo "Error: OpenSSL command failed. Please ensure OpenSSL is installed and configured correctly."
    rm -f openssl.cnf
    exit 1
fi

# Clean up the temporary config file
rm -f openssl.cnf

echo "Certificate and key have been generated in the cert folder."
echo "cert.pem and key.pem are ready for use."
