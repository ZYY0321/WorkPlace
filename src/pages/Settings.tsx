import { getState, patch, resetDemo, setProfile, setSetting, update, useStore } from '../lib/store';
import { monthStartOf, statMonth } from '../lib/selectors';
import { TODAY } from '../lib/date';
import { nav } from '../lib/router';
import { choose, confirm, I, img, open, Page, prompt, Row, Sheet, Switch, toast } from '../components/ui';
import { pickMonthStart } from '../components/pickers';
import { ImageButton } from '../components/bills';
import { copyText } from './Assistant';

const info = (title: string, body: string[]) => void open<void>((close) => <Sheet title={title} close={() => close()}>{body.map((x) => <p className="para" key={x}>{x}</p>)}</Sheet>);

export const Settings = () => {
  const s = useStore();
  const g = s.settings;
  const pick = async (title: string, list: string[], v: string) => choose(title, list.map((x) => ({ value: x, label: x })), v);
  return (
    <Page title="设置" cls="blue" testid="settings">
      <div className="card rows">
        <Row label="月统计起始日：" value={`每月${g.monthStart}日`} onClick={async () => { const v = await pickMonthStart(g.monthStart); if (v) { setSetting({ monthStart: v }); patch({ month: statMonth(TODAY, monthStartOf(getState())) }); } }} />
        <Row label="胖咔回复设置" value={g.replyStyle} onClick={async () => { const v = await pick('胖咔回复设置', ['温柔鼓励', '毒舌吐槽', '简洁理性'], g.replyStyle); if (v) setSetting({ replyStyle: v }); }} />
        <Row label="货币单位" value={g.currency} onClick={() => info('货币单位', ['当前版本仅支持人民币（¥）。'])} />
        <Row label="展示自动记账截图"><Switch label="展示自动记账截图" on={g.showShots} set={(v) => setSetting({ showShots: v })} /></Row>
        <Row label="地点展示"><Switch label="地点展示" on={g.showPlace} set={(v) => setSetting({ showPlace: v })} /></Row>
        <Row label="优惠推荐"><Switch label="优惠推荐" on={g.showPromo} set={(v) => setSetting({ showPromo: v })} /></Row>
      </div>
      <div className="card rows"><Row label="推送服务" desc="网页演示环境仅保存偏好，不会发送通知"><Switch label="推送服务" on={g.push} set={(v) => setSetting({ push: v })} /></Row>
        {g.push && <div className="push">{Object.entries(g.pushItems).map(([k, v]) => <button key={k} role="checkbox" aria-checked={v} onClick={() => setSetting({ pushItems: { ...g.pushItems, [k]: !v } })}>{k}<i className={v ? 'on' : ''}><I n="check" size={10} w={3} /></i></button>)}</div>}
        <Row label="应用图标" value={g.appIcon} onClick={async () => { const v = await pick('应用图标', ['默认', '经典蓝', '暖阳橙'], g.appIcon); if (v) setSetting({ appIcon: v }); }} /></div>
      <div className="card rows"><Row label="帮助与反馈" onClick={() => info('帮助与反馈', ['记一笔：首页底部输入栏，或日历页右下角加号。', '改预算：预算管理页点金额旁的铅笔；长按某一天可单独设置日预算。', '数据只保存在当前浏览器，清除网站数据会丢失，请定期在「导入导出」中备份。'])} /><Row label="关于App" onClick={() => info('关于卡皮记账', ['卡皮记账 Web 演示版 1.9.0', '所有数据仅保存在本机浏览器，不会上传。'])} /></div>
      <div className="card rows"><Row label="恢复演示数据"><button className="link" onClick={async () => { if (await confirm('恢复演示数据？', '当前所有修改都会被覆盖。', '恢复', true)) { resetDemo(); toast('已恢复演示数据'); } }}>恢复</button></Row>
        <Row label="删除所有历史账单数据"><button className="link red" onClick={async () => { if (await confirm('删除所有历史账单？', `将删除全部账本的 ${s.bills.length} 条记录，账本、预算与账户设置会保留。`, '删除', true)) { patch({ bills: [] }); toast('已删除全部账单'); } }}>删除</button></Row></div>
    </Page>
  );
};

export const Profile = () => {
  const s = useStore();
  const p = s.profile;
  const more = async () => { const v = await choose('更多', [{ value: '/settings', label: '设置' }, { value: '/io', label: '导入导出' }]); if (v) nav(v); };
  return (
    <Page title="关于你" cls="blue" testid="profile" right={<button className="ib" aria-label="更多" onClick={more}><I n="dots" /></button>}>
      <div className="ava"><img src={p.avatar || img('avatar')} alt="头像" /><ImageButton label="更换头像" onImage={(x) => setProfile({ avatar: x })}><I n="camera" size={14} /></ImageButton></div>
      <button className="free" onClick={() => info('记账功能「永久免费」', ['记账、预算、统计、资产管理等核心功能全部免费使用。'])}><img src={img('capy-free')} alt="" />记账功能「永久免费」<span>查看详情</span></button>
      <div className="card rows">
        <Row label="昵称" value={p.name} onClick={async () => { const v = await prompt('昵称', { value: p.name, max: 12, check: (x) => (x ? undefined : '昵称不能为空') }); if (v) update((x) => ({ ...x, profile: { ...x.profile, name: v }, ledgers: x.ledgers.map((l) => ({ ...l, members: l.members.map((m) => (m === x.profile.name ? v : m)) })) })); }} />
        <Row label="性别" value={p.gender} placeholder="未填写" onClick={async () => { const v = await choose('性别', ['女', '男', '保密'].map((x) => ({ value: x, label: x })), p.gender); if (v) setProfile({ gender: v }); }} />
        <Row label="手机" value={p.phone} onClick={async () => { const v = await prompt('手机', { numeric: true, max: 11, placeholder: '请输入11位手机号', check: (x) => (/^1\d{10}$/.test(x) ? undefined : '手机号格式不正确') }); if (v) setProfile({ phone: `${v.slice(0, 3)}****${v.slice(7)}` }); }} />
        <Row label="微信"><button className="pill link" onClick={() => { setProfile({ wechat: !p.wechat }); toast(p.wechat ? '已解绑（模拟）' : '已绑定（模拟）'); }}>{p.wechat ? '解绑' : '去绑定'}</button></Row>
        <Row label="ID"><span>{p.id}</span><button className="ib" aria-label="复制ID" onClick={() => copyText(p.id)}><I n="copy" size={13} /></button></Row>
        <Row label="版本号" value="1.9.0" />
      </div>
      <button className="logout" onClick={async () => { if (await confirm('退出登录？', '演示版没有账号系统，本地数据会保留。', '退出')) { nav('/'); toast('已退出（模拟）'); } }}>退出登录</button>
    </Page>
  );
};
