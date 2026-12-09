export const RESOURCES = ['electricity', 'water']
export const ROLES = ['resident', 'warden', 'admin']

export const BCRYPT_COST = 10
export const JWT_EXPIRY_HOURS = 8
export const LOGIN_MAX_FAILED_ATTEMPTS_PER_MINUTE = 5

export const CSV_MAX_BYTES = 2 * 1024 * 1024
export const EXTREME_VALUE_MULTIPLIER = 10
export const READING_EDIT_WINDOW_HOURS = 24

export const SAME_HOUR_HISTORY_DAYS = 14
export const MIN_HISTORY_DAYS = 7
export const SPIKE_STD_DEV_MULTIPLIER = 2
export const SPIKE_MEAN_PERCENT = 150
export const HIGH_SEVERITY_MEAN_PERCENT = 200
export const DAILY_TOTAL_PERCENT = 150
export const DAILY_TOTAL_HISTORY_DAYS = 7
export const NIGHT_LEAK_START_HOUR_IST = 1
export const NIGHT_LEAK_END_HOUR_IST = 5
export const NIGHT_LEAK_CONSECUTIVE_HOURS = 3
export const RESOLVE_NOTE_MIN_LENGTH = 5

export const DEFAULT_NIGHT_LEAK_LITRES_PER_HOUR = 150
export const DEFAULT_ABSOLUTE_MAX_ELECTRICITY_KWH_PER_HOUR = 40
export const DEFAULT_ABSOLUTE_MAX_WATER_LITRES_PER_HOUR = 3000

export const PEAK_BAND_FACTOR = 1.25
export const PEAK_MIN_DAYS = 3
export const PEAK_TOP_HOURS_COUNT = 3
export const PEAK_ALLOWED_PERIOD_DAYS = [7, 14, 30]

export const CHALLENGE_MIN_TARGET_PERCENT = 5
export const CHALLENGE_MAX_TARGET_PERCENT = 50
export const CHALLENGE_MIN_DAYS = 7
export const CHALLENGE_MAX_DAYS = 30
export const BASELINE_WEEKS = 4
export const BASELINE_MIN_DAYS = 7
export const POINTS_TARGET_MET = 10
export const POINTS_EXCEEDED_BONUS = 5
export const EXCEEDED_BONUS_MARGIN_PERCENT_POINTS = 5

export const LEADERBOARD_MIN_DATA_PERCENT = 80
