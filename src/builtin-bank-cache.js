// Only public, versioned built-in question banks: never stores answers, favorites, notes or keys.
// A snapshot is a complete subject; pending stores at most one revision per file.
window.StudyHubBuiltInCache=(()=>{
    let opening;
    function open(){
        if(!opening)opening=new Promise(resolve=>{
            let request;
            try{if(!window.indexedDB){resolve(null);return;}request=indexedDB.open('studyhub-builtin-cache',1);}catch{resolve(null);return;}
            const timer=setTimeout(()=>resolve(null),1500);
            request.onupgradeneeded=()=>{
                request.result.createObjectStore('snapshots',{keyPath:'subject'});
                request.result.createObjectStore('pending',{keyPath:'path'});
            };
            request.onsuccess=()=>{clearTimeout(timer);const db=request.result;db.onversionchange=()=>{db.close();opening=null;};resolve(db);};
            request.onerror=request.onblocked=()=>{clearTimeout(timer);resolve(null);};
        });
        return opening;
    }
    async function operation(stores,mode,work){
        const db=await open().catch(()=>null);if(!db)return null;
        return new Promise(resolve=>{
            let tx,result=null;
            const timer=setTimeout(()=>{try{tx?.abort();}catch{}resolve(null);},2500);
            const done=value=>{clearTimeout(timer);resolve(value);};
            try{
                tx=db.transaction(stores,mode);
                tx.oncomplete=()=>done(result);
                tx.onerror=tx.onabort=()=>done(null);
                work(tx,value=>{result=value;});
            }catch{try{tx?.abort();}catch{}done(null);}
        });
    }
    const get=(store,key)=>operation([store],'readonly',(tx,done)=>{
        const request=tx.objectStore(store).get(key);
        request.onsuccess=()=>done(request.result||null);
    });
    const savePart=part=>operation(['pending'],'readwrite',(tx,done)=>{
        tx.objectStore('pending').put(part);done(true);
    });
    function saveSnapshot(snapshot){
        // Publish the complete snapshot atomically, then remove only consumed pending revisions.
        return operation(['snapshots','pending'],'readwrite',(tx,done)=>{
            const store=tx.objectStore('snapshots'),pending=tx.objectStore('pending');
            const previous=store.get(snapshot.subject);
            previous.onsuccess=()=>{
                // A slower load in another tab must not replace a newer completed snapshot.
                if(previous.result?.startedAt>snapshot.startedAt){done(false);return;}
                store.put(snapshot);
                for(const part of snapshot.parts){
                    const request=pending.get(part.path);
                    request.onsuccess=()=>{
                        if(request.result?.revision===part.revision)pending.delete(part.path);
                    };
                }
                done(true);
            };
        });
    }
    return {getSnapshot:subject=>get('snapshots',subject),getPart:path=>get('pending',path),savePart,saveSnapshot};
})();
