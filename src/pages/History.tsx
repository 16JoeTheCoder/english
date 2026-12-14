import { useEffect, useState } from 'preact/hooks';
import { api, fmtBand, fmtDate, type Attempt } from '../lib/api';
import { task1, task2 } from '../../shared/content';
import { latest } from './Home';

const title = (a: Attempt) => a.task === 'T1' ? task1.find(x => x.id === a.prompt_id)?.title : task2.find(x => x.id === a.prompt_id)?.text;

export function History() {
  const [list, setList] = useState<Attempt[] | null>(null);
  useEffect(() => { api<Attempt[]>('/api/attempts').then(setList).catch(() => setList([])); }, []);
  if (!list) return <div class="wrap page" aria-busy="true" />;
  const l = latest(list);
  return <div class="wrap page">
    <h1>History</h1>
    <p class="muted">Writing band {fmtBand(l.writing)}, from your latest Task 1 ({fmtBand(l.t1)}) and Task 2 ({fmtBand(l.t2)}). Task 2 counts twice.</p>
    {list.length === 0 ? <p>No marked scripts yet. <a href="/write/2">Write your first essay</a>.</p> :
      <div class="scroll-x"><table class="ledger"><thead><tr><th>Date</th><th>Task</th><th>Question</th><th>Band</th><th /></tr></thead><tbody>
        {list.map(a => <tr key={a.id}>
          <td class="mono">{fmtDate(a.created_at)}</td><td>{a.task === 'T1' ? '1' : '2'}{a.parent_id ? ' · revised' : ''}</td>
          <td style="max-width:52ch">{title(a)}</td><td class="mono">{fmtBand(a.band)}</td><td><a href={`/result/${a.id}`}>Open</a></td>
        </tr>)}
      </tbody></table></div>}
  </div>;
}
