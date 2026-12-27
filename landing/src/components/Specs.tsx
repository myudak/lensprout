import { Table, TableBody, TableCell, TableHead, TableRow } from './ui/table';

const rows = [
  ['Capture', 'Screen or window in desktop Chrome'],
  ['Audio', 'Microphone and system audio when available'],
  ['Countdown', 'Off, 3, 5 or 10 seconds'],
  ['Aspect ratio', 'Original, 16:9, 9:16, 1:1 or 4:3'],
  ['MP4', '720p to 4K at 30 or 60 fps, with audio'],
  ['GIF', 'Adjustable width, frame rate and looping'],
];

export default function Specs() {
  return (
    <Table aria-label="Recording and export options">
      <TableBody>
        {rows.map(([label, value]) => (
          <TableRow key={label}>
            <TableHead scope="row">{label}</TableHead>
            <TableCell>{value}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
