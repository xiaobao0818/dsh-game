/* AudioManager.ts —— 音乐/音效各自开关 + 从 resources/audio 加载 AudioClip */
import { AudioSource, AudioClip, resources, Node } from 'cc';

export class AudioManager {
  constructor() {
    this.clips = {};
    this.musicOn = true;
    this.sfxOn = true;
    this.ready = false;
    this.musicName = 'bgm';
    this.lastSfx = {};
  }
  init(hostNode) {
    this.host = hostNode;
    this.music = hostNode.addComponent(AudioSource);
    this.music.loop = true;
    this.music.volume = 0.35;
    this.sfx = hostNode.addComponent(AudioSource);
    this.sfx.volume = 0.6;
    this.sfx.loop = false;
  }
  load() {
    return new Promise((resolve) => {
      resources.loadDir('audio', AudioClip, (err, clips) => {
        if (!err && clips) for (const c of clips) this.clips[c.name] = c;
        this.ready = Object.keys(this.clips).length > 0;
        resolve(this.ready);
      });
    });
  }
  playMusic(name) {
    const clip = this.clips[name || this.musicName];
    if (!clip) return false;
    this.musicName = name || this.musicName;
    if (!this.musicOn) return false;
    if (this.music.playing && this.music.clip === clip) return true;
    this.music.stop();
    this.music.clip = clip;
    this.music.play();
    return true;
  }
  sfxPlay(name) {
    if (!this.sfxOn) return false;
    const clip = this.clips[name];
    if (!clip) return false;
    try { this.sfx.playOneShot(clip, 1); } catch (e) { return false; }
    return true;
  }
  setMusic(on) { this.musicOn = !!on; if (!on) { try { this.music.stop(); } catch (e) { /* ignore */ } } else this.playMusic(this.musicName); }
  setSfx(on) { this.sfxOn = !!on; }
}
