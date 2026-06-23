import React, { useState } from 'react';
import { useSimulationStore } from '../store/useSimulationStore';

export function Dashboard() {
  const [isEngineeringMode, setIsEngineeringMode] = useState(false);
  
  const engineState = useSimulationStore(state => state.engineState);
  const metrics = useSimulationStore(state => state.metrics);
  const sendCommand = useSimulationStore(state => state.sendCommand);
  
  const replay = useSimulationStore(state => state.replayState);
  const analytics = useSimulationStore(state => state.analyticsReport);
  const verification = useSimulationStore(state => state.verificationReport);

  const formatTime = (totalFrames: number) => {
    return (totalFrames / 60.0).toFixed(1) + "s";
  };

  return (
    <div className="sidebar" style={{ width: '380px', overflowY: 'auto' }}>
      <div className="header">
        <div className={`status-dot ${replay?.is_replaying ? 'running' : (engineState === 'IDLE' ? 'idle' : 'running')}`}></div>
        <h2 className="header-title">TwinDrive AI</h2>
      </div>

      <div style={{ marginBottom: '15px', display: 'flex', gap: '10px' }}>
        <button 
          className={`btn ${!isEngineeringMode ? 'btn-primary' : ''}`} 
          style={{ flex: 1, padding: '6px', fontSize: '11px' }}
          onClick={() => setIsEngineeringMode(false)}
        >
          DEMO
        </button>
        <button 
          className={`btn ${isEngineeringMode ? 'btn-primary' : ''}`} 
          style={{ flex: 1, padding: '6px', fontSize: '11px' }}
          onClick={() => setIsEngineeringMode(true)}
        >
          ENGINEERING
        </button>
      </div>

      {/* 1. Simulation Control */}
      <div className="glass-panel">
        <div className="panel-header">
          <span>Simulation Engine</span>
          <span className="highlight-cyan">{replay?.is_replaying ? 'REPLAY MODE' : engineState}</span>
        </div>
        {!replay?.is_replaying ? (
          <div className="control-grid">
            <button className="btn btn-primary" onClick={() => sendCommand('START_SCENARIO')} disabled={engineState !== 'IDLE' && engineState !== 'SCENARIO_COMPLETED'}>
              EXECUTE RUN
            </button>
            <button className="btn btn-danger" onClick={() => sendCommand('RESET')}>
              RESET
            </button>
          </div>
        ) : (
          <div className="control-grid">
            <button className="btn btn-danger" onClick={() => sendCommand('REPLAY_STOP')}>
              EXIT REPLAY
            </button>
          </div>
        )}
      </div>

      {/* 2. Timeline Scrubber (Only visible after completion or during replay) */}
      {isEngineeringMode && (engineState === 'SCENARIO_COMPLETED' || replay?.is_replaying) && (
        <div className="glass-panel">
          <div className="panel-header">Flight Data Recorder (FDR)</div>
          
          <div style={{ marginBottom: '10px', display: 'flex', gap: '8px' }}>
            {!replay?.is_replaying && (
               <button className="btn btn-primary" onClick={() => sendCommand('REPLAY_START')}>OPEN REPLAY</button>
            )}
            {replay?.is_replaying && (
              <>
                <button className="btn" onClick={() => sendCommand(replay.is_paused ? 'REPLAY_PLAY' : 'REPLAY_PAUSE')}>
                  {replay.is_paused ? '▶ PLAY' : '⏸ PAUSE'}
                </button>
                <select 
                  style={{ background: '#1e293b', color: 'white', border: '1px solid #334155', borderRadius: '4px', padding: '0 8px' }}
                  value={replay.playback_speed}
                  onChange={(e) => sendCommand('REPLAY_SPEED', { speed: parseFloat(e.target.value) })}
                >
                  <option value="0.25">0.25x</option>
                  <option value="0.5">0.5x</option>
                  <option value="1.0">1.0x</option>
                  <option value="2.0">2.0x</option>
                </select>
              </>
            )}
          </div>

          {replay?.is_replaying && (
            <div style={{ marginTop: '15px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#94a3b8' }}>
                <span>{formatTime(replay.current_frame)}</span>
                <span>{formatTime(replay.total_frames)}</span>
              </div>
              <input 
                type="range" 
                min="0" 
                max={replay.total_frames - 1} 
                value={replay.current_frame} 
                onChange={(e) => sendCommand('REPLAY_SCRUB', { frame: parseInt(e.target.value) })}
                style={{ width: '100%', cursor: 'pointer' }}
              />
            </div>
          )}
        </div>
      )}

      {/* 3. Live Telemetry */}
      <div className="telemetry-grid">
        <div className="glass-panel telemetry-card">
          <div className="telemetry-label">Speed</div>
          <div className="telemetry-value highlight-emerald">
            {metrics.speed_kmh.toFixed(1)} <span className="telemetry-unit">km/h</span>
          </div>
        </div>
        {isEngineeringMode && (
          <div className="glass-panel telemetry-card">
            <div className="telemetry-label">Acceleration</div>
            <div className="telemetry-value highlight-cyan">
              {metrics.acceleration_g.toFixed(2)} <span className="telemetry-unit">G</span>
            </div>
          </div>
        )}
      </div>

      {/* 4. Verification Engine Results */}
      {isEngineeringMode && verification && verification.length > 0 && (
        <div className="glass-panel">
          <div className="panel-header">Verification Engine</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {verification.map((rule: any, i: number) => (
              <div key={i} style={{ borderLeft: `3px solid ${rule.status === 'PASS' ? '#10b981' : '#ef4444'}`, paddingLeft: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 'bold' }}>
                  <span>{rule.name}</span>
                  <span style={{ color: rule.status === 'PASS' ? '#10b981' : '#ef4444' }}>{rule.status}</span>
                </div>
                <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>{rule.explanation}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. Post-Run Analytics */}
      {isEngineeringMode && analytics && Object.keys(analytics).length > 0 && (
        <div className="glass-panel">
          <div className="panel-header">Engineering Analytics</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#94a3b8' }}>Total Distance:</span>
              <span style={{ color: '#e2e8f0' }}>{analytics.total_distance_m.toFixed(1)} m</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#94a3b8' }}>Max Speed:</span>
              <span style={{ color: '#e2e8f0' }}>{analytics.max_speed_kmh.toFixed(1)} km/h</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#94a3b8' }}>Braking Distance:</span>
              <span style={{ color: '#e2e8f0' }}>{analytics.braking_distance_m.toFixed(2)} m</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#94a3b8' }}>Reaction Time:</span>
              <span style={{ color: '#e2e8f0' }}>{analytics.reaction_time_s.toFixed(2)} s</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#94a3b8' }}>Min Clearance:</span>
              <span style={{ color: '#e2e8f0' }}>{analytics.clearance_margin_m.toFixed(2)} m</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#94a3b8' }}>Max Deceleration:</span>
              <span style={{ color: '#e2e8f0' }}>{analytics.max_deceleration_g.toFixed(2)} G</span>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
