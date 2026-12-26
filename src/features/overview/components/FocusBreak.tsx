import { useEffect, useState } from 'react';
import { Button } from '@/ui/primitives';

const cards = [
  '两分钟速写：用三个关键词概括今天学到的东西。',
  '反向清单：写下一件今天可以放心不做的事。',
  '给明天的自己留一句话，告诉自己从哪里继续。',
  '关掉三个用不到的标签页，留下眼前最重要的那个。',
  '假装在教朋友，用两句话讲清刚学会的概念。',
  '把最难开始的那件事，拆成一个两分钟能做完的动作。',
];

export function FocusBreak() {
  const [card, setCard] = useState(-1);
  const [duration, setDuration] = useState(0);
  const [left, setLeft] = useState(0);
  const [end, setEnd] = useState<number | null>(null);
  useEffect(() => {
    if (end === null) return;
    function tick() {
      const remaining = Math.max(0, Number(end) - Date.now());
      setLeft(remaining);
      if (!remaining) setEnd(null);
    }
    const interval = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [end]);

  const seconds = Math.ceil(left / 1000);
  const clock = [Math.floor(seconds / 60), seconds % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
  return (
    <details className="task-details focus-break">
      <summary>
        抽个挑战 · 专注计时
        {duration > 0 && (left ? ' · ' + clock : ' · 时间到')}
      </summary>
      <div className="stack">
        <p role="status">
          {left === 0 && duration > 0
            ? '时间到，休息一下吧。'
            : (cards[card] ?? '抽一个两分钟挑战，或直接开始专注。')}
        </p>
        <div className="actions">
          {duration === 0 ? (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  const pick = Math.floor(
                    Math.random() * (cards.length - (card >= 0 ? 1 : 0)),
                  );
                  setCard(card >= 0 && pick >= card ? pick + 1 : pick);
                }}
              >
                {card < 0 ? '抽一张' : '换一张'}
              </Button>
              {[2, 10, 25].map((minutes) => (
                <Button
                  key={minutes}
                  variant="secondary"
                  onClick={() => {
                    const ms = minutes * 60000;
                    setDuration(ms);
                    setLeft(ms);
                    setEnd(Date.now() + ms);
                  }}
                >
                  {minutes} 分钟
                </Button>
              ))}
            </>
          ) : (
            <>
              {left > 0 && (
                <Button
                  onClick={() => {
                    if (end === null) setEnd(Date.now() + left);
                    else {
                      setLeft(Math.max(0, end - Date.now()));
                      setEnd(null);
                    }
                  }}
                >
                  {end === null ? '继续' : '暂停'}
                </Button>
              )}
              <Button
                variant="secondary"
                onClick={() => {
                  setDuration(0);
                  setLeft(0);
                  setEnd(null);
                }}
              >
                {left ? '结束计时' : '再来一轮'}
              </Button>
            </>
          )}
        </div>
        <small>收起后继续计时，离开首页或刷新会结束。不会自动记录工时。</small>
      </div>
    </details>
  );
}
