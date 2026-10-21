import { TrainingMirror } from './TrainingMirror.tsx';
import { TreatyTable } from './TreatyTable.tsx';
import './frontier-rooms.css';

export type FrontierRoomsProps = {initial: 'mirror' | 'treaty'; onComplete?: (id: string) => void};
export function FrontierRooms({initial,onComplete}:FrontierRoomsProps) {
  return initial==='mirror'?<TrainingMirror onComplete={onComplete}/>:<TreatyTable onComplete={onComplete}/>;
}
