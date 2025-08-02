"""
ML Services for Violence Detection

- threaded_movinet_detector: Multi-threaded MoviNet A2 Stream violence detection
- movinet_violence_detector: Legacy single-threaded detector
"""

from .threaded_movinet_detector import ThreadedMoviNetDetector, get_threaded_detector

__all__ = ['ThreadedMoviNetDetector', 'get_threaded_detector'] 