const Camera = require('../models/Camera');
const Anomaly = require('../models/Anomaly');

// Get dashboard statistics
exports.getDashboardStats = async (req, res) => {
  try {
    const totalCameras = await Camera.countDocuments();
    const activeCameras = await Camera.countDocuments({ status: 'active' });
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const anomaliesToday = await Anomaly.countDocuments({
      timestamp: { $gte: today }
    });
    
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    
    const anomaliesThisWeek = await Anomaly.countDocuments({
      timestamp: { $gte: weekAgo }
    });

    res.json({
      totalCameras,
      activeCameras,
      anomaliesToday,
      anomaliesThisWeek
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ message: 'Error fetching dashboard statistics' });
  }
};

// Get weekly anomalies data
exports.getWeeklyAnomalies = async (req, res) => {
  try {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    
    const anomalies = await Anomaly.aggregate([
      {
        $match: {
          timestamp: { $gte: weekAgo }
        }
      },
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$timestamp" }
          },
          anomalies: { $sum: 1 }
        }
      },
      {
        $project: {
          _id: 0,
          day: "$_id",
          anomalies: 1
        }
      },
      {
        $sort: { day: 1 }
      }
    ]);

    // Fill in missing days with zero anomalies
    const result = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      const dayData = anomalies.find(a => a.day === dateStr) || {
        day: dateStr,
        anomalies: 0
      };
      
      result.unshift(dayData);
    }

    res.json(result);
  } catch (error) {
    console.error('Error fetching weekly anomalies:', error);
    res.status(500).json({ message: 'Error fetching weekly anomalies data' });
  }
}; 