import json
from collections import Counter
import os; R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','')
K={(j['case_id'],j['req_id']):j for j in map(json.loads,open(R+'cases2/key.jsonl'))}
V={(j['case_id'],j['req_id']):j for j in map(json.loads,open(R+'review/reviewer_labels2.jsonl'))}
assert K.keys()==V.keys()
C=['COMPLIES','DEVIATES','MISSING','NOT_SURE']
def kappa(a,b,cats):
    n=len(a); po=sum(x==y for x,y in zip(a,b))/n
    ca,cb=Counter(a),Counter(b); pe=sum(ca[c]*cb[c] for c in cats)/n/n
    return po,pe,(po-pe)/(1-pe)
ks=sorted(K); a=[K[k]['expected_verdict'] for k in ks]; b=[V[k]['verdict'] for k in ks]
po,pe,k4=kappa(a,b,C); print(f'raw {po:.4f} pe {pe:.4f} kappa4 {k4:.4f} n={len(ks)} agree={sum(x==y for x,y in zip(a,b))}')
ab=[x=='DEVIATES' for x in a]; bb=[x=='DEVIATES' for x in b]
po2,pe2,k2=kappa(ab,bb,[True,False]); print(f'binary raw {po2:.4f} kappa {k2:.4f}')
acc=sum(V[k]['verdict'] in K[k].get('acceptable_verdicts',[K[k]['expected_verdict']]) for k in ks); print('acceptable-match',acc,acc/len(ks))
# acceptable-adjusted kappa: treat reviewer label as key label when acceptable
b2=[K[k]['expected_verdict'] if V[k]['verdict'] in K[k]['acceptable_verdicts'] else V[k]['verdict'] for k in ks]
print('kappa4 acceptable-adjusted %.4f'%kappa(a,b2,C)[2])
print('key dist',Counter(a)); print('rev dist',Counter(b))
print('confusion (key rows x reviewer cols)')
print(' '*10+' '.join(f'{c[:8]:>9}' for c in C))
for x in C: print(f'{x[:9]:>9} '+' '.join(f'{sum(1 for p,q in zip(a,b) if p==x and q==y):>9}' for y in C))
print('---DISAGREEMENTS---')
for k in ks:
    kk,vv=K[k],V[k]
    if kk['expected_verdict']!=vv['verdict']:
        print(json.dumps(dict(id=k,key=kk['expected_verdict'],acc=kk['acceptable_verdicts'],kval=kk['expected_submittal_value'],kq=kk['submittal_quote'],kp=kk['submittal_page'],trap=kk['trap_type'],amb=kk['ambiguous'],knote=kk['notes'],rev=vv['verdict'],rval=vv['submitted_value'],rnote=vv['note']),ensure_ascii=False))
