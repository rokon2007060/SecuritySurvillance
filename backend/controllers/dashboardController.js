const Camera = require('../models/Camera');
const Anomaly = require('../models/Anomaly');

// Get dashboard statistics
exports.getDashboardStats = async (req, res) => {
  try {
    const totalCameras = await Camera.countDocuments();
    const activeCameras = await Camera.countDocuments({ status: 'active' });
    
    // Get total anomaly count
    const totalAnomalies = await Anomaly.countDocuments();
    
    // Get today's anomalies
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const anomaliesToday = await Anomaly.countDocuments({
      timestamp: { $gte: today }
    });
    
    // Get this week's anomalies
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    
    const anomaliesThisWeek = await Anomaly.countDocuments({
      timestamp: { $gte: weekAgo }
    });
    
    // Get recent anomalies (last 24 hours) with hourly breakdown
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    
    const recentAnomalies = await Anomaly.find({
      timestamp: { $gte: dayAgo }
    }).sort({ timestamp: 1 });
    
    // Group anomalies by hour for trend chart
    const hourlyGroups = {};
    
    // Initialize all hours in the last 24 hours
    for (let i = 0; i < 24; i++) {
      const hourDate = new Date(Date.now() - (23 - i) * 60 * 60 * 1000);
      const hourKey = hourDate.toISOString().substring(0, 13);
      hourlyGroups[hourKey] = {
        hour: i,
        timestamp: hourDate.toISOString(),
        count: 0
      };
    }
    
    // Fill in actual counts
    recentAnomalies.forEach(anomaly => {
      const hourKey = new Date(anomaly.timestamp).toISOString().substring(0, 13);
      if (hourlyGroups[hourKey]) {
        hourlyGroups[hourKey].count++;
      }
    });
    
    // Get anomaly counts by type
    const anomalyTypeStats = await Anomaly.aggregate([
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
          avgConfidence: { $avg: '$confidence' }
        }
      },
      {
        $sort: { count: -1 }
      }
    ]);
    
    // Get anomaly counts by severity
    const severityStats = await Anomaly.aggregate([
      {
        $group: {
          _id: '$severityLevel',
          count: { $sum: 1 }
        }
      }
    ]);
    
    res.json({
      totalCameras,
      activeCameras,
      totalAnomalies,
      anomaliesToday,
      anomaliesThisWeek,
      recentAnomalies: Object.values(hourlyGroups),
      anomalyTypeStats,
      severityStats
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
          anomalies: { $sum: 1 },
          severityHigh: {
            $sum: { $cond: [{ $eq: ["$severityLevel", "high"] }, 1, 0] }
          },
          severityMedium: {
            $sum: { $cond: [{ $eq: ["$severityLevel", "medium"] }, 1, 0] }
          },
          severityLow: {
            $sum: { $cond: [{ $eq: ["$severityLevel", "low"] }, 1, 0] }
          }
        }
      },
      {
        $project: {
          _id: 0,
          day: "$_id",
          anomalies: 1,
          severityHigh: 1,
          severityMedium: 1,
          severityLow: 1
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
      date.setDate(date.getDate() - (6 - i));
      const dateStr = date.toISOString().split('T')[0];
      
      const dayData = anomalies.find(a => a.day === dateStr) || {
        day: dateStr,
        anomalies: 0,
        severityHigh: 0,
        severityMedium: 0,
        severityLow: 0
      };
      
      result.push(dayData);
    }

    res.json(result);
  } catch (error) {
    console.error('Error fetching weekly anomalies:', error);
    res.status(500).json({ message: 'Error fetching weekly anomalies data' });
  }
};

// Get anomaly statistics by type
exports.getAnomalyTypeStats = async (req, res) => {
  try {
    const stats = await Anomaly.aggregate([
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
          avgConfidence: { $avg: '$confidence' }
        }
      },
      {
        $sort: { count: -1 }
      }
    ]);
    
    res.json(stats);
  } catch (error) {
    console.error('Error fetching anomaly type stats:', error);
    res.status(500).json({ message: 'Error fetching anomaly type statistics' });
  }
}; 