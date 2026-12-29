namespace lynchism.Services
{
    /// <summary>
    /// Счётчики попыток в памяти: защита входа и кодов из писем от подбора.
    /// </summary>
    public class AttemptLimiter
    {
        private readonly Dictionary<string, (int Count, DateTime Until)> _hits = new();
        private readonly object _lock = new();

        /// <summary>Засчитывает попытку; false — лимит за окно уже исчерпан.</summary>
        public bool TryUse(string key, int limit, TimeSpan window)
        {
            var now = DateTime.UtcNow;
            lock (_lock)
            {
                if (_hits.Count > 10000)
                {
                    foreach (var old in _hits.Where(h => h.Value.Until <= now).Select(h => h.Key).ToList())
                        _hits.Remove(old);
                }

                if (!_hits.TryGetValue(key, out var hit) || hit.Until <= now)
                    hit = (0, now.Add(window));

                if (hit.Count >= limit) return false;
                _hits[key] = (hit.Count + 1, hit.Until);
                return true;
            }
        }

        public void Reset(string key)
        {
            lock (_lock) _hits.Remove(key);
        }
    }
}
