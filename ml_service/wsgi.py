from app import create_app
import os

app = create_app()

if __name__ == "__main__":
    # Get port from environment or use default 5001
    port = int(os.environ.get("PORT", 5001))
    # Increased request timeout to 60 seconds for video processing
    app.config['TIMEOUT'] = 60
    app.run(host='0.0.0.0', port=port, debug=True)
