'use strict';

/**
 * Calculate attendance percentage
 * @param {number} present - Number of present sessions
 * @param {number} late - Number of late sessions
 * @param {number} excused - Number of excused sessions
 * @param {number} total - Total number of sessions
 * @param {Object} policy - Attendance policy settings
 * @param {boolean} policy.countLateAsPresent - Whether late counts as present
 * @param {boolean} policy.excludeExcused - Whether excused sessions are excluded from total
 * @returns {number} Attendance percentage (0-100)
 */
const calculateAttendancePercentage = (
  present = 0,
  late = 0,
  excused = 0,
  total = 0,
  policy = { countLateAsPresent: true, excludeExcused: true }
) => {
  if (total <= 0) return 0;

  const presentCount = policy.countLateAsPresent ? present + late : present;
  const effectiveTotal = policy.excludeExcused ? total - excused : total;

  if (effectiveTotal <= 0) return 100; // All sessions excused = full attendance

  const percentage = (presentCount / effectiveTotal) * 100;
  return Math.round(percentage * 100) / 100; // Round to 2 decimal places
};

/**
 * Determine attendance status against a threshold
 * @param {number} percentage - Calculated attendance percentage
 * @param {number} threshold - Minimum required percentage (default 75)
 * @returns {{ status: string, label: string, color: string }}
 */
const getThresholdStatus = (percentage, threshold = 75) => {
  if (percentage >= threshold) {
    return {
      status: 'safe',
      label: 'Above Threshold',
      color: 'green',
    };
  } else if (percentage >= threshold - 5) {
    return {
      status: 'approaching',
      label: 'Approaching Shortage',
      color: 'orange',
    };
  } else {
    return {
      status: 'shortage',
      label: 'Below Threshold',
      color: 'red',
    };
  }
};

/**
 * Calculate classes needed to reach threshold
 * @param {number} attended - Classes attended so far
 * @param {number} total - Total classes held so far
 * @param {number} threshold - Minimum required percentage (default 75)
 * @returns {Object} Info about classes needed or skippable
 */
const getClassesToAttend = (attended = 0, total = 0, threshold = 75) => {
  const currentPercentage = total > 0 ? (attended / total) * 100 : 0;

  if (currentPercentage >= threshold) {
    // Can bunk: find how many classes can be missed while staying above threshold
    // threshold <= attended / (total + x) * 100 → always false if bunking
    // Rearranging: attended >= threshold/100 * (total + missed)
    // missed <= attended / (threshold/100) - total
    const maxMissable = Math.floor(attended / (threshold / 100)) - total;
    return {
      status: 'safe',
      currentPercentage: Math.round(currentPercentage * 100) / 100,
      classesCanMiss: Math.max(0, maxMissable),
      classesNeeded: 0,
      message: maxMissable > 0
        ? `You can miss up to ${maxMissable} more class(es) and still meet the threshold.`
        : 'You are at the threshold. Do not miss any classes.',
    };
  } else {
    // Need to attend: find how many classes must be attended
    // threshold <= (attended + x) / (total + x) * 100
    // threshold/100 * (total + x) <= attended + x
    // threshold/100 * total + threshold/100 * x <= attended + x
    // threshold/100 * total - attended <= x - threshold/100 * x
    // threshold/100 * total - attended <= x(1 - threshold/100)
    // x >= (threshold/100 * total - attended) / (1 - threshold/100)
    const numerator = (threshold / 100) * total - attended;
    const denominator = 1 - threshold / 100;
    const classesNeeded = denominator > 0 ? Math.ceil(numerator / denominator) : Infinity;

    return {
      status: 'shortage',
      currentPercentage: Math.round(currentPercentage * 100) / 100,
      classesCanMiss: 0,
      classesNeeded: Math.max(0, classesNeeded),
      message: `You need to attend ${Math.max(0, classesNeeded)} more consecutive class(es) to reach ${threshold}%.`,
    };
  }
};

/**
 * Summarize attendance for multiple subjects
 * @param {Array} records - Array of { present, late, excused, total } objects
 * @param {Object} policy - Attendance policy
 * @returns {Object} Aggregated summary
 */
const summarizeAttendance = (records = [], policy = { countLateAsPresent: true, excludeExcused: true }) => {
  let totalPresent = 0;
  let totalLate = 0;
  let totalExcused = 0;
  let totalSessions = 0;

  for (const r of records) {
    totalPresent += r.present || 0;
    totalLate += r.late || 0;
    totalExcused += r.excused || 0;
    totalSessions += r.total || 0;
  }

  const overallPercentage = calculateAttendancePercentage(
    totalPresent,
    totalLate,
    totalExcused,
    totalSessions,
    policy
  );

  return {
    totalPresent,
    totalLate,
    totalExcused,
    totalAbsent: totalSessions - totalPresent - totalLate - totalExcused,
    totalSessions,
    overallPercentage,
  };
};

module.exports = {
  calculateAttendancePercentage,
  getThresholdStatus,
  getClassesToAttend,
  summarizeAttendance,
};
