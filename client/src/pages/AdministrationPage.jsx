import { useEffect, useState } from 'react'
import { createBlock, createFloor, createUser, fetchBlocks, fetchFloors, fetchSettings, fetchUsers, getErrorMessage, saveSettings, updateFloor, updateUser } from '../services/energyWatchApi'

const TABS = [
  { id: 'blocks', label: 'Blocks', icon: 'apartment' },
  { id: 'floors', label: 'Floors', icon: 'layers' },
  { id: 'users', label: 'Users', icon: 'group' },
  { id: 'thresholds', label: 'Alert Thresholds', icon: 'tune' },
]
const INPUT_CLASS = 'w-full bg-surface-container-low border border-outline-variant rounded-lg px-3 py-2 text-body-md focus:ring-2 focus:ring-primary'
const ROLE_BADGE = { admin: 'bg-blue-100 text-blue-800', warden: 'bg-purple-100 text-purple-800', resident: 'bg-emerald-100 text-emerald-800' }
const THRESHOLD_FIELDS = [
  { name: 'spikeStdDevMultiplier', title: 'Standard Deviation Multiplier', help: 'Flags a reading above the same-hour mean plus this many standard deviations.', unit: 'sigma multiplier', step: '0.1' },
  { name: 'spikeMeanPercent', title: 'Mean Percentage Spike Threshold', help: 'Flags a reading above this percentage of the same-hour mean (150 means 150%).', unit: '% of mean', step: '1' },
  { name: 'nightLeakLitresPerHour', title: 'Night-Leak Litres Per Hour Limit', help: 'Water above this for 3 hours in a row between 01:00 and 05:00 is a suspected leak.', unit: 'litres / hour', step: '1' },
  { name: 'absoluteMaxElectricityKwhPerHour', title: 'Absolute Maximum Electricity', help: 'Used when a floor has less than 7 days of history.', unit: 'kWh / hour per floor', step: '1' },
  { name: 'absoluteMaxWaterLitresPerHour', title: 'Absolute Maximum Water', help: 'Used when a floor has less than 7 days of history.', unit: 'litres / hour per floor', step: '1' },
]
const EMPTY_USER_FORM = { name: '', email: '', password: '', role: 'resident', blockId: '', floorId: '' }

function Field({ label, children }) {
  return (
    <div>
      <label className="block text-label-md text-on-surface-variant mb-1">{label}</label>
      {children}
    </div>
  )
}

export default function AdministrationPage() {
  const [activeTab, setActiveTab] = useState('blocks')
  const [blocks, setBlocks] = useState([])
  const [floors, setFloors] = useState([])
  const [users, setUsers] = useState([])
  const [settings, setSettings] = useState(null)
  const [blockForm, setBlockForm] = useState({ code: '', name: '' })
  const [floorForm, setFloorForm] = useState({ blockId: '', floorNo: '', residentCount: '' })
  const [userForm, setUserForm] = useState(EMPTY_USER_FORM)
  const [userSearchText, setUserSearchText] = useState('')
  const [message, setMessage] = useState({ text: '', isError: false })
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    Promise.all([fetchBlocks(), fetchFloors(), fetchUsers(), fetchSettings()])
      .then(([blockList, floorList, userList, savedSettings]) => {
        setBlocks(blockList)
        setFloors(floorList)
        setUsers(userList)
        setSettings(savedSettings)
      })
      .catch((error) => setMessage({ text: getErrorMessage(error), isError: true }))
  }, [reloadCount])

  async function runAction(action, successText) {
    try {
      await action()
      setMessage({ text: successText, isError: false })
      setReloadCount((count) => count + 1)
      return true
    } catch (error) {
      setMessage({ text: getErrorMessage(error), isError: true })
      return false
    }
  }

  async function handleBlockSubmit(event) {
    event.preventDefault()
    if (await runAction(() => createBlock(blockForm), 'Block saved.')) setBlockForm({ code: '', name: '' })
  }

  async function handleFloorSubmit(event) {
    event.preventDefault()
    const body = { blockId: floorForm.blockId || blocks[0]?._id, floorNo: Number(floorForm.floorNo), residentCount: Number(floorForm.residentCount) }
    if (await runAction(() => createFloor(body), 'Floor saved.')) setFloorForm({ blockId: '', floorNo: '', residentCount: '' })
  }

  function handleResidentCountEdit(floor) {
    const answer = window.prompt(`Resident count for ${floor.floorNo}`, floor.residentCount)
    if (answer === null) return
    runAction(() => updateFloor(floor._id, { residentCount: Number(answer) }), 'Resident count updated.')
  }

  async function handleUserSubmit(event) {
    event.preventDefault()
    const { blockId, ...rest } = userForm
    const body = { ...rest, blockIds: blockId ? [blockId] : [], floorId: userForm.role === 'resident' ? userForm.floorId : undefined }
    if (await runAction(() => createUser(body), 'User created.')) setUserForm(EMPTY_USER_FORM)
  }

  async function handleSettingsSubmit(event) {
    event.preventDefault()
    const body = Object.fromEntries(THRESHOLD_FIELDS.map((field) => [field.name, Number(settings[field.name])]))
    runAction(() => saveSettings(body), 'Thresholds saved.')
  }

  const visibleUsers = users.filter((person) => `${person.name} ${person.email}`.toLowerCase().includes(userSearchText.toLowerCase()))
  const floorsOfUserBlock = floors.filter((floor) => floor.blockId === userForm.blockId)

  return (
    <>
      <div>
        <h1 className="text-headline-md font-headline-md text-on-surface">System Administration</h1>
        <p className="text-body-md text-on-surface-variant">Manage hostel blocks, floors, users, and alert thresholds.</p>
      </div>

      {message.text && (
        <div role="alert" className={`rounded-lg p-4 ${message.isError ? 'bg-error-container text-on-error-container' : 'bg-emerald-100 text-emerald-800'}`}>{message.text}</div>
      )}

      <div className="flex border-b border-outline-variant/40 gap-8 overflow-x-auto">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`pb-3 border-b-2 font-title-md text-title-md flex items-center gap-2 transition-colors whitespace-nowrap ${activeTab === tab.id ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface'}`}
          >
            <span className="material-symbols-outlined text-sm">{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'blocks' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {blocks.map((block) => (
              <div key={block._id} className="bg-surface-container-lowest border border-outline-variant/60 rounded-xl p-space-md shadow-sm">
                <div className="flex justify-between items-start mb-3">
                  <span className="text-headline-sm font-headline-sm text-on-surface">Block {block.code}</span>
                  <span className="bg-emerald-100 text-emerald-800 text-label-sm px-2 py-0.5 rounded-full">Active</span>
                </div>
                <div className="text-body-sm text-on-surface-variant">{block.name}</div>
                <div className="text-body-sm text-on-surface-variant mt-1">{floors.filter((floor) => floor.blockId === block._id).length} floors</div>
              </div>
            ))}
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-xl p-space-lg mt-6">
            <h2 className="text-title-lg font-title-lg text-on-surface mb-4">Add Hostel Block</h2>
            <form className="grid grid-cols-1 md:grid-cols-3 gap-4" onSubmit={handleBlockSubmit}>
              <Field label="Block Code">
                <input className={INPUT_CLASS} placeholder="e.g. C" value={blockForm.code} onChange={(event) => setBlockForm({ ...blockForm, code: event.target.value })} required />
              </Field>
              <Field label="Block Name">
                <input className={INPUT_CLASS} placeholder="e.g. Block C" value={blockForm.name} onChange={(event) => setBlockForm({ ...blockForm, name: event.target.value })} required />
              </Field>
              <div className="flex items-end justify-end">
                <button className="bg-primary text-on-primary font-label-lg px-4 py-2 rounded-lg" type="submit">Save Block</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeTab === 'floors' && (
        <div className="space-y-6">
          <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low border-b border-outline-variant/60 text-label-sm text-on-surface-variant">
                  <th className="p-4">Floor</th>
                  <th className="p-4">Block Assignment</th>
                  <th className="p-4">Resident Count</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/30 text-body-md">
                {floors.map((floor) => (
                  <tr key={floor._id}>
                    <td className="p-4 font-medium">Floor {floor.floorNo}</td>
                    <td className="p-4">Block {blocks.find((block) => block._id === floor.blockId)?.code}</td>
                    <td className="p-4 tabular-nums">{floor.residentCount} Residents</td>
                    <td className="p-4 text-right">
                      <button aria-label="Edit resident count" onClick={() => handleResidentCountEdit(floor)} className="text-outline hover:text-on-surface p-1"><span className="material-symbols-outlined text-sm">edit</span></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-xl p-space-lg">
            <h2 className="text-title-lg font-title-lg text-on-surface mb-4">Add Floor</h2>
            <form className="grid grid-cols-1 md:grid-cols-3 gap-4" onSubmit={handleFloorSubmit}>
              <Field label="Floor Number">
                <input className={INPUT_CLASS} type="number" min="0" placeholder="3" value={floorForm.floorNo} onChange={(event) => setFloorForm({ ...floorForm, floorNo: event.target.value })} required />
              </Field>
              <Field label="Block Assignment">
                <select className={INPUT_CLASS} value={floorForm.blockId || blocks[0]?._id || ''} onChange={(event) => setFloorForm({ ...floorForm, blockId: event.target.value })}>
                  {blocks.map((block) => <option key={block._id} value={block._id}>Block {block.code}</option>)}
                </select>
              </Field>
              <Field label="Resident Count">
                <input className={INPUT_CLASS} type="number" min="0" placeholder="30" value={floorForm.residentCount} onChange={(event) => setFloorForm({ ...floorForm, residentCount: event.target.value })} required />
              </Field>
              <div className="md:col-span-3 flex justify-end gap-3 mt-2">
                <button className="bg-primary text-on-primary font-label-lg px-4 py-2 rounded-lg" type="submit">Save Floor</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="space-y-6">
          <div className="relative w-72">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-outline"><span className="material-symbols-outlined text-sm">search</span></span>
            <input aria-label="Filter users" className="bg-surface-container-low border border-outline-variant/50 rounded-lg pl-9 pr-4 py-1.5 text-body-md w-full" placeholder="Filter users..." type="text" value={userSearchText} onChange={(event) => setUserSearchText(event.target.value)} />
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low border-b border-outline-variant/60 text-label-sm text-on-surface-variant">
                  <th className="p-4">Name</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">Role</th>
                  <th className="p-4">Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/30 text-body-md">
                {visibleUsers.map((person) => (
                  <tr key={person._id}>
                    <td className="p-4 font-medium">{person.name}</td>
                    <td className="p-4 text-on-surface-variant">{person.email}</td>
                    <td className="p-4"><span className={`text-label-sm px-2 py-0.5 rounded-full capitalize ${ROLE_BADGE[person.role]}`}>{person.role}</span></td>
                    <td className="p-4">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input aria-label={`Active: ${person.name}`} checked={person.isActive} onChange={() => runAction(() => updateUser(person._id, { isActive: !person.isActive }), 'User updated.')} className="sr-only peer" type="checkbox" />
                        <div className="w-9 h-5 bg-outline-variant peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                      </label>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant/60 rounded-xl p-space-lg">
            <h2 className="text-title-lg font-title-lg text-on-surface mb-4">Add User</h2>
            <form className="grid grid-cols-1 md:grid-cols-3 gap-4" onSubmit={handleUserSubmit}>
              <Field label="Name"><input className={INPUT_CLASS} value={userForm.name} onChange={(event) => setUserForm({ ...userForm, name: event.target.value })} required /></Field>
              <Field label="Email"><input className={INPUT_CLASS} type="email" value={userForm.email} onChange={(event) => setUserForm({ ...userForm, email: event.target.value })} required /></Field>
              <Field label="Password"><input className={INPUT_CLASS} type="password" minLength="8" value={userForm.password} onChange={(event) => setUserForm({ ...userForm, password: event.target.value })} required /></Field>
              <Field label="Role">
                <select className={INPUT_CLASS} value={userForm.role} onChange={(event) => setUserForm({ ...userForm, role: event.target.value })}>
                  <option value="resident">Resident</option>
                  <option value="warden">Warden</option>
                  <option value="admin">Admin</option>
                </select>
              </Field>
              {userForm.role !== 'admin' && (
                <Field label="Block">
                  <select className={INPUT_CLASS} value={userForm.blockId} onChange={(event) => setUserForm({ ...userForm, blockId: event.target.value, floorId: '' })} required>
                    <option value="">Select block</option>
                    {blocks.map((block) => <option key={block._id} value={block._id}>Block {block.code}</option>)}
                  </select>
                </Field>
              )}
              {userForm.role === 'resident' && (
                <Field label="Floor">
                  <select className={INPUT_CLASS} value={userForm.floorId} onChange={(event) => setUserForm({ ...userForm, floorId: event.target.value })} required>
                    <option value="">Select floor</option>
                    {floorsOfUserBlock.map((floor) => <option key={floor._id} value={floor._id}>Floor {floor.floorNo}</option>)}
                  </select>
                </Field>
              )}
              <div className="md:col-span-3 flex justify-end">
                <button className="bg-primary text-on-primary font-label-lg px-4 py-2 rounded-lg flex items-center gap-2" type="submit">
                  <span className="material-symbols-outlined text-sm">person_add</span>
                  Add User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeTab === 'thresholds' && settings && (
        <form className="bg-surface-container-lowest border border-outline-variant/60 rounded-xl p-space-lg" onSubmit={handleSettingsSubmit}>
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-title-lg font-title-lg text-on-surface">Alert Thresholds</h2>
              <p className="text-body-md text-on-surface-variant">Parameters that trigger abnormal-usage alerts across all floors.</p>
            </div>
            <button className="bg-primary text-on-primary font-label-lg px-4 py-2 rounded-lg hover:bg-primary/90 transition-colors" type="submit">Save Configuration</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {THRESHOLD_FIELDS.map((field) => (
              <div key={field.name} className="bg-surface-container-low p-space-md rounded-lg border border-outline-variant/40">
                <label htmlFor={field.name} className="block text-title-md font-title-md text-on-surface mb-1">{field.title}</label>
                <p className="text-body-sm text-on-surface-variant mb-3">{field.help}</p>
                <div className="flex items-center gap-4">
                  <input id={field.name} className="bg-surface border border-outline-variant rounded-lg px-3 py-2 w-32 text-body-md font-bold tabular-nums focus:ring-2 focus:ring-primary" type="number" min="0" step={field.step} value={settings[field.name]} onChange={(event) => setSettings({ ...settings, [field.name]: event.target.value })} required />
                  <span className="text-body-md text-on-surface-variant">{field.unit}</span>
                </div>
              </div>
            ))}
          </div>
        </form>
      )}
    </>
  )
}
