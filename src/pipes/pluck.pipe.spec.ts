/// <reference types="jasmine" />
import { PluckPipe } from './pluck.pipe';

describe('PluckPipe', () => {
  it('create an instance', () => {
    const pipe = new PluckPipe();
    expect(pipe).toBeTruthy();
  });

  it('should pluck the given key from every item', () => {
    const pipe = new PluckPipe();
    expect(pipe.transform([{ id: 'A' }, { id: 'B' }], 'id')).toEqual(['A', 'B']);
  });

  it('should return undefined entries for items missing the key', () => {
    const pipe = new PluckPipe();
    expect(pipe.transform<string | undefined>([{ id: 'A' }, {}], 'id')).toEqual(['A', undefined]);
  });

  it('should return an empty array for empty input', () => {
    const pipe = new PluckPipe();
    expect(pipe.transform([], 'id')).toEqual([]);
  });
});
